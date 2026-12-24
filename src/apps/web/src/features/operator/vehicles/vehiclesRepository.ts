import { ApiError } from "@/shared/api/error";
import { buildVehicleSeats } from "./buildVehicleSeats";
import {
  rows,
  metadata,
  saveMetadata,
  request,
  typeIndex,
  vehicleTypes,
  type Row,
} from "../liveOriginalApi";
import {
  vehicleSchema,
  vehicleInputSchema,
  vehicleSeatCodes,
  type OperatorVehicle,
  type VehicleInput,
} from "./vehicles.schema";
import { stateLabel } from "@/shared/api/livePresentation";
const endpoint = "/api/v1/operator/buses";
function adapt(bus: Row, extra: Row = {}): OperatorVehicle {
  const type = extra.type ?? typeIndex(bus.type);
  const codes = vehicleSeatCodes(
    type,
    extra.rearSeats,
    extra.cabinCapacity,
    extra.lowerRooms,
  );
  const actualSeats = (bus.seats ?? []) as Row[];
  const customLayout =
    actualSeats.length > 0 &&
    (actualSeats.length !== codes.length ||
      actualSeats.some((s) => !codes.includes(s.code)));
  return vehicleSchema.parse({
    ...extra,
    id: bus.id,
    plate: bus.plateNumber,
    type,
    ...(customLayout
      ? {
          actualSeats,
          layoutLabel:
            bus.type === "STANDARD" ? "Xe ghế ngồi" : stateLabel(bus.type),
        }
      : {}),
    disabledSeats: actualSeats
      .filter((s: Row) => !s.enabled)
      .map((s: Row) => s.code),
    assignment: null,
  });
}
export async function getOperatorVehicles(
  signal?: AbortSignal,
): Promise<OperatorVehicle[]> {
  const [b, m] = await Promise.all([
    rows(endpoint, signal),
    metadata("buses", signal),
  ]);
  return b.map((v) => adapt(v, m[v.id]));
}
async function bus(id: string): Promise<Row> {
  const value = (await rows(endpoint)).find((v) => v.id === id);
  if (!value) throw Error("Không tìm thấy xe.");
  return value;
}
async function replace(id: string, extra: Row): Promise<OperatorVehicle> {
  const current = await bus(id);
  const meta = { ...(await metadata("buses"))[id], ...extra };
  const type = meta.type ?? typeIndex(current.type);
  const seats = buildVehicleSeats(type, meta, current.seats);
  const saved = await request(`${endpoint}/${id}/seats`, "PUT", seats);
  await saveMetadata("buses", id, meta);
  return adapt(saved, meta);
}
export async function createOperatorVehicle(
  input: VehicleInput,
): Promise<OperatorVehicle> {
  const value = vehicleInputSchema.parse(input);
  try {
    const created = await request(endpoint, "POST", {
      plateNumber: value.plate,
      type: vehicleTypes[value.type],
      amenities: [],
      expectedVersion: 0,
      seats: buildVehicleSeats(value.type),
    });
    return adapt(created, {});
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.code === "RESOURCE_CONFLICT")
        throw new Error("Biển số xe đã tồn tại.", { cause: error });
      if (error.status === 400)
        throw new Error("Kiểm tra biển số, loại xe và sơ đồ ghế.", {
          cause: error,
        });
    }
    throw error;
  }
}
export async function setVehicleSeatPermission(
  id: string,
  code: string,
  enabled: boolean,
): Promise<OperatorVehicle> {
  const current = await bus(id);
  if (!current.seats?.some((seat: Row) => seat.code === code))
    throw Error("Không tìm thấy ghế trên xe.");
  const saved = await request(
    `${endpoint}/${encodeURIComponent(id)}/seats/${encodeURIComponent(code)}/permission`,
    "PATCH",
    {
      enabled,
      expectedVersion: current.expectedVersion,
    },
  );
  return adapt(saved, (await metadata("buses"))[id]);
}
export const setVehicleRearConfiguration = (
  id: string,
  rearSeats: number,
): Promise<OperatorVehicle> => replace(id, { rearSeats });
export const setVehicleCabinConfiguration = (
  id: string,
  cabinCapacity: number,
): Promise<OperatorVehicle> => replace(id, { cabinCapacity });
export const setVehicleRoomConfiguration = (
  id: string,
  lowerRooms: number,
): Promise<OperatorVehicle> => replace(id, { lowerRooms });
