import { vehicleTypes } from "../liveOriginalApi";
import { vehicleSeatCodes, type OperatorVehicle } from "./vehicles.schema";

type Layout = Pick<
  OperatorVehicle,
  "rearSeats" | "cabinCapacity" | "lowerRooms"
>;

export function buildVehicleSeats(
  type: number,
  layout: Layout = {},
  existing: { code: string; enabled: boolean }[] = [],
) {
  const model = vehicleTypes[type];
  if (!model) throw new Error("Loại xe không hợp lệ.");
  const seatType =
    model.includes("SLEEPER") || model.startsWith("ROOM_") ? "SLEEPER" : "VIP";
  const disabled = new Set(
    existing.filter((s) => !s.enabled).map((s) => s.code),
  );
  const codes = vehicleSeatCodes(
    type,
    layout.rearSeats,
    layout.cabinCapacity,
    layout.lowerRooms,
  );
  return codes.map((code) => {
    const position = Number(code.slice(1)) - 1;
    return {
      code,
      deck: code.startsWith("T") ? 2 : 1,
      row: Math.floor(position / 3) + 1,
      column: (position % 3) + 1,
      type: seatType,
      enabled: !disabled.has(code),
    };
  });
}
