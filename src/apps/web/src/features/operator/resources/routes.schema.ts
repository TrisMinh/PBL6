import { z } from "zod";
export const STOP_KIND = {
  pickup: "Điểm đón",
  dropoff: "Điểm trả",
  both: "Điểm đón & trả",
};
export const stopSchema = z.object({
  id: z.string().min(1),
  stopId: z.guid().optional(),
  name: z.string().trim().min(1).max(100),
  address: z.string().trim().min(1).max(200),
  kind: z.enum(["pickup", "dropoff", "both"]),
  km: z.number().finite().min(0).max(5000),
  offsetMinutes: z.number().int().min(0).max(4320).optional(),
});
const routeFields = z
  .object({
    id: z.string().min(1).max(128),
    name: z.string().trim().min(1).max(100).optional(),
    direction: z.enum(["one-way", "both"]).optional(),
    note: z.string().max(2000).optional(),
    origin: z.string().trim().min(1).max(80),
    destination: z.string().trim().min(1).max(80),
    region: z.string().trim().min(1).max(100),
    distance: z.number().finite().positive().max(5000),
    hours: z.number().finite().min(0.25).max(72),
    status: z.enum(["active", "paused"]),
    stops: z.array(stopSchema).min(2).max(30),
  })
  .strict()
  .refine((route) => route.origin !== route.destination, {
    message: "Điểm đi và điểm đến phải khác nhau.",
  })
  .refine((route) => route.stops.every((stop) => stop.km <= route.distance), {
    message: "Khoảng cách điểm dừng không được vượt chiều dài tuyến.",
  })
  .refine(
    (route) =>
      new Set(route.stops.map((stop) => stop.id)).size === route.stops.length,
    { message: "Mã điểm dừng bị trùng." },
  );
export const routeInputSchema = routeFields
  .transform((route) => ({
    ...route,
    stops: [...route.stops].sort((a, b) => a.km - b.km),
  }))
  .superRefine((route, ctx) => {
    const names = new Set<string>();
    for (const [index, stop] of route.stops.entries()) {
      const minutes =
        stop.offsetMinutes ??
        Math.round((stop.km / route.distance) * route.hours * 60);
      const previous = route.stops[index - 1];
      const previousMinutes = previous
        ? (previous.offsetMinutes ??
          Math.round((previous.km / route.distance) * route.hours * 60))
        : 0;
      if (minutes > Math.round(route.hours * 60) || minutes < previousMinutes)
        ctx.addIssue({
          code: "custom",
          message:
            "Thời gian đến điểm phải tăng theo hành trình và không vượt thời lượng tuyến.",
        });
      if (index === 0 && (stop.km !== 0 || minutes !== 0))
        ctx.addIssue({
          code: "custom",
          message: "Điểm xuất phát phải ở km 0 và phút 0.",
        });
      if (
        index === route.stops.length - 1 &&
        (stop.km !== route.distance || minutes !== Math.round(route.hours * 60))
      )
        ctx.addIssue({
          code: "custom",
          message: "Điểm cuối phải khớp tổng khoảng cách và thời lượng tuyến.",
        });
      const name = stop.name.toLowerCase();
      if (names.has(name)) {
        ctx.addIssue({ code: "custom", message: "Tên điểm dừng bị trùng." });
      }
      names.add(name);
      if (
        (index === 0 && stop.kind === "dropoff") ||
        (index === route.stops.length - 1 && stop.kind === "pickup")
      ) {
        ctx.addIssue({
          code: "custom",
          message:
            "Điểm đầu phải cho đón khách và điểm cuối phải cho trả khách.",
        });
      }
    }
  });
export type RouteInput = z.infer<typeof routeInputSchema>;
export type RouteStop = z.infer<typeof stopSchema>;
export const operatorRouteSchema = routeFields.safeExtend({
  distance: z.number().finite().nonnegative().max(5000),
  stops: z.array(stopSchema.extend({ address: z.string().max(200) })).max(30),
  updatedAt: z.union([z.iso.datetime({ offset: true }), z.literal("")]),
});
export type OperatorRoute = z.infer<typeof operatorRouteSchema>;
export const routeResponseSchema = z.object({
  items: z.array(operatorRouteSchema),
});
export const routeFiltersSchema = z.object({
  search: z.string().max(100).default(""),
  region: z.string().max(100).default("all"),
  status: z.enum(["all", "active", "paused"]).default("all"),
  route: z.string().default("RT-HCM-DLI"),
});
export type RouteFilters = z.infer<typeof routeFiltersSchema>;
