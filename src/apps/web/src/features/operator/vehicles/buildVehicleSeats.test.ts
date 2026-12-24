import { describe, expect, it, vi } from "vitest";
import { VEHICLE_TYPES } from "./vehicles.schema";
import { buildVehicleSeats } from "./buildVehicleSeats";
import { createOperatorVehicle } from "./vehiclesRepository";
import { request } from "../liveOriginalApi";

vi.mock("../liveOriginalApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../liveOriginalApi")>()),
  request: vi.fn(),
}));

describe("operator bus layouts", () => {
  it.each(VEHICLE_TYPES.map((model, i) => ({ ...model, i })))(
    "$name",
    ({ capacity, decks, i }) => {
      const seats = buildVehicleSeats(i);
      expect(seats).toHaveLength(capacity);
      expect(new Set(seats.map((s) => s.code)).size).toBe(capacity);
      expect(
        new Set(seats.map((s) => [s.deck, s.row, s.column].join(":"))).size,
      ).toBe(capacity);
      expect(new Set(seats.map((s) => s.deck)).size).toBe(decks);
      expect(
        seats.every(
          (s) =>
            s.type ===
            ([1, 2, 3, 4, 12, 13, 14].includes(i) ? "VIP" : "SLEEPER"),
        ),
      ).toBe(true);
    },
  );

  it("keeps disabled seats when adjusting capacity", () => {
    const seats = buildVehicleSeats(13, { cabinCapacity: 21 }, [
      { code: "D01", enabled: false },
    ]);
    expect(seats).toHaveLength(21);
    expect(seats[0].enabled).toBe(false);
  });

  it("creates a bus and all seats with a single request", async () => {
    const seats = buildVehicleSeats(0);
    vi.mocked(request).mockResolvedValueOnce({
      id: "bus",
      plateNumber: "43B-123.45",
      type: "SLEEPER_40",
      seats,
    });
    await createOperatorVehicle({ plate: "43B-123.45", type: 0 });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(
      "/api/v1/operator/buses",
      "POST",
      expect.objectContaining({ type: "SLEEPER_40", seats }),
    );
  });
});
