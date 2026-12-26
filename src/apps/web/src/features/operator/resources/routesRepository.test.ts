import { expect, it, vi } from "vitest";
import { request } from "../liveOriginalApi";
import { CREATE_ROUTE_SAMPLE as sample } from "./createRouteDraft";
import { saveOperatorRoute } from "./routesRepository";

vi.mock("../liveOriginalApi", () => ({ request: vi.fn() }));

it("rejects out-of-range, duplicate and invalid terminal stops before sending", async () => {
  for (const change of [{ name: sample.stops[0].name }, { km: 311 }]) {
    const stops = structuredClone(sample.stops);
    Object.assign(stops[1], change);
    await expect(
      saveOperatorRoute({ ...sample, stops }, true),
    ).rejects.toThrow();
  }
  const stops = structuredClone(sample.stops);
  stops[0].kind = "dropoff";
  await expect(saveOperatorRoute({ ...sample, stops }, true)).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
});

it("creates the four-stop sample and its metadata in a single POST", async () => {
  vi.mocked(request).mockResolvedValueOnce({
    id: "route-id",
    status: "ACTIVE",
    name: sample.name,
    origin: sample.origin,
    destination: sample.destination,
    durationMinutes: 420,
    distanceKm: 310,
    stops: sample.stops.map((s) => ({
      ...s,
      pickupAllowed: s.kind !== "dropoff",
      dropoffAllowed: s.kind !== "pickup",
    })),
  });
  const saved = await saveOperatorRoute(
    { ...sample, stops: [...sample.stops].reverse() },
    true,
  );
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith(
    "/api/v1/operator/routes",
    "POST",
    expect.objectContaining({
      metadata: sample,
      paused: false,
      stops: [0, 24, 115, 420].map((offsetMinutes, sequence) =>
        expect.objectContaining({ sequence, offsetMinutes }),
      ),
    }),
  );
  expect(saved.stops).toEqual(sample.stops);
});

it("preserves entered stop times rather than estimating them from distance", async () => {
  const stops = sample.stops.map((stop, index) => ({
    ...stop,
    offsetMinutes: [0, 40, 160, 420][index],
  }));
  vi.mocked(request).mockResolvedValueOnce({
    id: "route-id",
    status: "ACTIVE",
    name: sample.name,
    origin: sample.origin,
    destination: sample.destination,
    durationMinutes: 420,
    distanceKm: 310,
    stops: stops.map((stop) => ({
      ...stop,
      pickupAllowed: stop.kind !== "dropoff",
      dropoffAllowed: stop.kind !== "pickup",
    })),
  });
  const saved = await saveOperatorRoute({ ...sample, stops }, true);
  expect(request).toHaveBeenLastCalledWith(
    "/api/v1/operator/routes",
    "POST",
    expect.objectContaining({
      stops: [0, 40, 160, 420].map((offsetMinutes) =>
        expect.objectContaining({ offsetMinutes }),
      ),
    }),
  );
  expect(saved.stops.map((stop) => stop.offsetMinutes)).toEqual([
    0, 40, 160, 420,
  ]);
});
