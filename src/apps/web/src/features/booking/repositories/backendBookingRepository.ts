import { MAX_SEATS_PER_BOOKING } from "@/features/booking/schemas/passengerCount.schema";
import { z } from "zod";
import { couponQuoteSchema } from "@/features/trips/api/coupons";
import { apiJson } from "@/shared/api/client";
import {
  backendSeatSchema,
  bookingSchema,
  holdSchema,
} from "@/shared/api/contracts";
import { bookingAction } from "@/shared/api/bookingError";
import { readApiSession } from "@/shared/api/session";
import { ApiError } from "@/shared/api/error";
import {
  getBackendTrip,
  toTrip,
} from "@/features/trips/repositories/backendTripRepository";
import { useBookingDraftStore } from "../store/bookingDraftStore";
import type { BookingRepository } from "./bookingRepository";
import type { BookingSession } from "../types/booking";
import type { SeatLayout, SeatStatus } from "../types/seat";

const metadataSchema = z.object({
  owner: z.string(),
  pickupStopId: z.guid().optional(),
  dropoffStopId: z.guid().optional(),
  paymentChannel: z.enum(["PREPAID", "PAY_LATER"]).optional(),
  prepaidRequired: z.boolean().optional(),
  attempt: z.string().optional(),
  holdRequest: z
    .object({
      seatIds: z.array(z.string()),
      pickupStopId: z.string(),
      dropoffStopId: z.string(),
    })
    .optional(),
  holdToken: z.string().optional(),
  selectionRequest: z
    .object({
      key: z.string(),
      seatIds: z.array(z.string()),
      holdToken: z.string().optional(),
    })
    .optional(),
  bookingId: z.string().optional(),
  coupon: couponQuoteSchema.optional(),
  couponRejected: z.boolean().optional(),
});
export const keyFor = (id: string): string => `blue-live-booking:${id}`;
export function hasLiveSeatSession(id: string): boolean {
  return Boolean(
    metadataSchema.safeParse(
      JSON.parse(sessionStorage.getItem(keyFor(id)) ?? "null"),
    ).data?.holdToken,
  );
}
export async function cancelLiveSeatSession(token: string): Promise<void> {
  await apiJson(
    `/api/v1/seat-holds/${encodeURIComponent(token)}?cancelSession=true`,
    z.unknown(),
    {
      method: "DELETE",
      idempotencyKey: `cancel-session-${token}`,
    },
  );
}

export async function cancelSeatDraft(id: string): Promise<void> {
  draftFor(id);
  const meta = metadataSchema.parse(
    JSON.parse(sessionStorage.getItem(keyFor(id)) ?? "null"),
  );
  if (meta.holdToken) await cancelLiveSeatSession(meta.holdToken);
  sessionStorage.removeItem(keyFor(id));
}
function owner(): string {
  const session = readApiSession();
  if (!session)
    throw new ApiError(
      "AUTHENTICATION_REQUIRED",
      401,
      "Vui lòng đăng nhập để đặt vé.",
    );
  return session.user.id;
}
function draftFor(id: string): BookingSession {
  const draft = useBookingDraftStore.getState().draft;
  const meta = metadataSchema.safeParse(
    JSON.parse(sessionStorage.getItem(keyFor(id)) ?? "null"),
  );
  if (
    !draft ||
    draft.sessionId !== id ||
    !meta.success ||
    meta.data.owner !== owner()
  )
    throw new ApiError(
      "AUTHENTICATION_REQUIRED",
      401,
      "Phiên đặt vé không thuộc tài khoản hiện tại.",
    );
  return { ...draft, status: "active" };
}
export async function getLiveSeatLayout(
  tripId: string,
  signal?: AbortSignal,
): Promise<SeatLayout> {
  const draft = useBookingDraftStore.getState().draft;
  const ownership =
    draft?.tripId === tripId && !draft.bookingId
      ? metadataSchema.safeParse(
          JSON.parse(sessionStorage.getItem(keyFor(draft.sessionId)) ?? "null"),
        )
      : undefined;
  const token =
    ownership?.success && ownership.data.owner === readApiSession()?.user.id
      ? ownership.data.holdToken
      : undefined;
  const [trip, inventory, hold] = await Promise.all([
    getBackendTrip(tripId, signal),
    apiJson(
      `/api/v1/trips/${encodeURIComponent(tripId)}/seats`,
      z.object({ tripId: z.string(), seats: z.array(backendSeatSchema) }),
      { signal },
    ),
    token
      ? apiJson(`/api/v1/seat-holds/${encodeURIComponent(token)}`, holdSchema, {
          signal,
        })
      : undefined,
  ]);
  const counters = { lower: 0, upper: 0 };
  const view = toTrip(trip);
  return {
    tripId,
    trip: view,
    vehicleType: view.vehicleType,
    // The public inventory has no physical coordinates. Display an ordered selection grid.
    items: inventory.seats.map((seat) => {
      const deck = /^B/i.test(seat.code)
        ? ("upper" as const)
        : ("lower" as const);
      const index = counters[deck]++;
      const status =
        seat.status === "BOOKED" ? "sold" : seat.status.toLowerCase();
      return {
        id: seat.id,
        code: seat.code,
        deck,
        row: Math.floor(index / 3),
        column: index % 3,
        heldBySession:
          hold?.status === "ACTIVE" &&
          hold.seats.some((held) => held.id === seat.id),
        status: (["available", "held", "sold", "disabled"].includes(status)
          ? status
          : "disabled") as SeatStatus,
      };
    }),
  };
}
export const backendBookingRepository: BookingRepository = {
  createSession: (tripId, passengerCount, options = {}) =>
    bookingAction(async () => {
      const user = owner();
      const trip = await getBackendTrip(tripId, options.signal);
      if (!trip.sellable || !["SCHEDULED", "BOARDING"].includes(trip.status))
        throw new ApiError("TRIP_NOT_SELLABLE", 422, "Chuyến đã ngừng bán.");
      const hold = await apiJson(
        `/api/v1/trips/${encodeURIComponent(tripId)}/seat-holds/current`,
        holdSchema.optional(),
        { signal: options.signal, cache: "no-store" },
      );
      const existing = useBookingDraftStore.getState().draft;
      if (
        hold &&
        existing?.tripId === tripId &&
        !existing.bookingId &&
        Date.parse(existing.expiresAt) === Date.parse(hold.expiresAt) &&
        existing.selectedSeatIds.length === hold.seats.length &&
        hold.seats.every((seat) => existing.selectedSeatIds.includes(seat.id))
      ) {
        const meta = metadataSchema.safeParse(
          JSON.parse(
            sessionStorage.getItem(keyFor(existing.sessionId)) ?? "null",
          ),
        );
        if (meta.success && meta.data.owner === user)
          return { ...existing, status: "active" };
      }
      const sessionId = crypto.randomUUID();
      sessionStorage.setItem(
        keyFor(sessionId),
        JSON.stringify({ owner: user, holdToken: hold?.holdToken }),
      );
      return {
        sessionId,
        tripId,
        passengerCount: hold?.seats.length || passengerCount,
        selectedSeatIds: hold?.seats.map((seat) => seat.id) ?? [],
        passengers: [],
        // No seats are held until the first authoritative selection response.
        expiresAt: hold?.expiresAt ?? new Date().toISOString(),
        totalVnd:
          hold?.seats.reduce((sum, seat) => sum + seat.price.amount, 0) ?? 0,
        status: "active",
      };
    }),
  getSeats: (tripId, signal) =>
    bookingAction(() => getLiveSeatLayout(tripId, signal)),
  replaceSeats: (id, seatIds, signal) =>
    bookingAction(async () => {
      const draft = draftFor(id);
      if (
        draft.bookingId ||
        JSON.parse(sessionStorage.getItem(keyFor(id)) ?? "{}").attempt
      )
        throw new ApiError("BOOKING_LOCKED", 409, "Đơn đã được tạo.");
      const trip = await getBackendTrip(draft.tripId, signal);
      if (!trip.sellable || !["SCHEDULED", "BOARDING"].includes(trip.status))
        throw new ApiError("TRIP_NOT_SELLABLE", 422, "Chuyến đã ngừng bán.");
      if (
        seatIds.length > MAX_SEATS_PER_BOOKING ||
        new Set(seatIds).size !== seatIds.length
      )
        throw new ApiError(
          "VALIDATION_ERROR",
          400,
          `Mỗi tài khoản được giữ tối đa ${MAX_SEATS_PER_BOOKING} ghế trên một chuyến.`,
        );
      let meta = metadataSchema.parse(
        JSON.parse(sessionStorage.getItem(keyFor(id)) ?? "null"),
      );
      const pickup =
        trip.stops.find(
          (stop) => stop.id === meta.pickupStopId && stop.pickupAllowed,
        ) ?? trip.stops.find((stop) => stop.pickupAllowed);
      const dropoff =
        trip.stops.find(
          (stop) => stop.id === meta.dropoffStopId && stop.dropoffAllowed,
        ) ?? [...trip.stops].reverse().find((stop) => stop.dropoffAllowed);
      if (!pickup || !dropoff || pickup.sequence >= dropoff.sequence)
        throw new ApiError(
          "VALIDATION_ERROR",
          400,
          "Chuyến chưa có điểm đón/trả hợp lệ.",
        );
      const pickupStopId = pickup.id;
      const dropoffStopId = dropoff.id;
      async function reconcileSelection(): Promise<
        z.infer<typeof holdSchema> | undefined
      > {
        const request = meta.selectionRequest;
        if (!request) return undefined;
        const hold = await apiJson(
          request.holdToken
            ? `/api/v1/seat-holds/${encodeURIComponent(request.holdToken)}`
            : `/api/v1/trips/${draft.tripId}/seat-holds`,
          holdSchema,
          {
            method: request.holdToken ? "PUT" : "POST",
            signal,
            idempotencyKey: request.key,
            body: {
              seatIds: request.seatIds,
              pickupStopId,
              dropoffStopId,
            },
          },
        ).catch((error: unknown) => {
          if (
            error instanceof ApiError &&
            error.status >= 400 &&
            error.status < 500
          ) {
            meta = { ...meta, selectionRequest: undefined };
            sessionStorage.setItem(keyFor(id), JSON.stringify(meta));
          }
          throw error;
        });
        meta = {
          ...meta,
          holdToken: hold.holdToken,
          selectionRequest: undefined,
          coupon: undefined,
        };
        sessionStorage.setItem(keyFor(id), JSON.stringify(meta));
        return hold;
      }
      // Finish an ambiguous previous request before changing its selection.
      const recovered = await reconcileSelection();
      if (seatIds.length === 0) {
        if (meta.holdToken && recovered?.seats.length !== 0) {
          meta = {
            ...meta,
            selectionRequest: {
              key: crypto.randomUUID(),
              seatIds: [],
              holdToken: meta.holdToken,
            },
          };
          sessionStorage.setItem(keyFor(id), JSON.stringify(meta));
          const cleared = await reconcileSelection();
          if (
            cleared?.status !== "ACTIVE" ||
            Date.parse(cleared.expiresAt) <= Date.now()
          )
            throw new ApiError(
              "HOLD_EXPIRED",
              409,
              "Đã hết thời gian giữ ghế.",
            );
        }
        return {
          ...draft,
          selectedSeatIds: [],
          passengers: [],
          totalVnd: 0,
          status: "active" as const,
        };
      }
      let hold =
        recovered &&
        recovered.seats.length === seatIds.length &&
        recovered.seats.every((seat) => seatIds.includes(seat.id))
          ? recovered
          : undefined;
      if (!hold) {
        meta = {
          ...meta,
          selectionRequest: {
            key: crypto.randomUUID(),
            seatIds: [...seatIds],
            holdToken: meta.holdToken,
          },
        };
        sessionStorage.setItem(keyFor(id), JSON.stringify(meta));
        hold = await reconcileSelection();
      }
      if (
        !hold ||
        hold.status !== "ACTIVE" ||
        Date.parse(hold.expiresAt) <= Date.now()
      )
        throw new ApiError("HOLD_EXPIRED", 409, "Đã hết thời gian giữ ghế.");
      return {
        ...draft,
        passengerCount: seatIds.length,
        expiresAt: hold.expiresAt,
        selectedSeatIds: [...seatIds],
        bookingAttemptKey: draft.bookingAttemptKey
          ? crypto.randomUUID()
          : undefined,
        totalVnd: hold.seats.reduce((sum, seat) => sum + seat.price.amount, 0),
        passengers: draft.passengers.filter((passenger) =>
          seatIds.includes(passenger.seatId),
        ),
      };
    }),
  replacePassengers: (id, contact, passengers) =>
    bookingAction(async () => {
      const draft = draftFor(id);
      if (
        draft.bookingId ||
        JSON.parse(sessionStorage.getItem(keyFor(id)) ?? "{}").attempt
      )
        throw new ApiError("BOOKING_LOCKED", 409, "Đơn đã được tạo.");
      return { ...draft, contact, passengers: [...passengers] };
    }),
  createBooking: (id, attempt, signal) =>
    bookingAction(async () => {
      const draft = draftFor(id);
      if (
        !draft.contact ||
        !draft.passengers.length ||
        draft.passengers.length !== draft.selectedSeatIds.length
      )
        throw new ApiError(
          "VALIDATION_ERROR",
          400,
          "Vui lòng nhập đủ thông tin hành khách.",
        );
      const meta = metadataSchema.parse(
        JSON.parse(sessionStorage.getItem(keyFor(id)) ?? "null"),
      );
      const trip = await getBackendTrip(draft.tripId, signal);
      if (!trip.sellable || !["SCHEDULED", "BOARDING"].includes(trip.status))
        throw new ApiError("TRIP_NOT_SELLABLE", 422, "Chuyến đã ngừng bán.");
      const pickup = meta.pickupStopId
        ? trip.stops.find(
            (stop) => stop.id === meta.pickupStopId && stop.pickupAllowed,
          )
        : trip.stops.find((stop) => stop.pickupAllowed);
      const dropoff = meta.dropoffStopId
        ? trip.stops.find(
            (stop) => stop.id === meta.dropoffStopId && stop.dropoffAllowed,
          )
        : [...trip.stops].reverse().find((stop) => stop.dropoffAllowed);
      if (!pickup || !dropoff || pickup.sequence >= dropoff.sequence)
        throw new ApiError(
          "VALIDATION_ERROR",
          400,
          "Chuyến chưa có điểm đón/trả hợp lệ.",
        );
      if (meta.paymentChannel === "PAY_LATER" && !trip.allowPayLater)
        throw new ApiError(
          "PAY_LATER_NOT_ALLOWED",
          409,
          "Chuyến này không cho phép thanh toán sau.",
        );
      const holdRequest = meta.holdRequest ?? {
        seatIds: draft.selectedSeatIds,
        pickupStopId: pickup.id,
        dropoffStopId: dropoff.id,
      };
      sessionStorage.setItem(
        keyFor(id),
        JSON.stringify({ ...meta, attempt, holdRequest }),
      );
      // Retry the SAME hold and booking requests after an ambiguous network failure.
      const hold = await (
        meta.holdToken
          ? apiJson(
              `/api/v1/seat-holds/${encodeURIComponent(meta.holdToken)}`,
              holdSchema,
              { signal },
            )
          : apiJson(`/api/v1/trips/${draft.tripId}/seat-holds`, holdSchema, {
              method: "POST",
              signal,
              idempotencyKey: `web-hold-${attempt}`,
              body: holdRequest,
            })
      ).catch((error: unknown) => {
        // A definitive seat conflict created no hold. Allow a new selection;
        // ambiguous network errors must retain the original retry request.
        if (
          !meta.holdToken &&
          error instanceof ApiError &&
          ((error.status === 409 && error.code.includes("SEAT")) ||
            error.status === 429)
        ) {
          sessionStorage.setItem(
            keyFor(id),
            JSON.stringify({
              ...meta,
              attempt: undefined,
              holdRequest: undefined,
            }),
          );
          const current = useBookingDraftStore.getState().draft;
          if (current?.sessionId === id)
            useBookingDraftStore
              .getState()
              .setDraft({ ...current, bookingAttemptKey: crypto.randomUUID() });
        }
        throw error;
      });
      sessionStorage.setItem(
        keyFor(id),
        JSON.stringify({
          ...meta,
          attempt,
          holdRequest,
          holdToken: hold.holdToken,
        }),
      );
      const expectedTotal = meta.coupon?.total ?? draft.totalVnd;
      const booking = await apiJson("/api/v1/bookings", bookingSchema, {
        method: "POST",
        signal,
        idempotencyKey: `web-booking-${attempt}`,
        body: {
          holdToken: hold.holdToken,
          contact: draft.contact,
          passengers: draft.passengers.map((p) => ({
            seatId: p.seatId,
            fullName: p.fullName,
            documentType: null,
            documentNumber: null,
            pickupStopId: pickup.id,
            dropoffStopId: dropoff.id,
          })),
          expectedTotal,
          ...(meta.coupon ? { couponCode: meta.coupon.code } : {}),
          currency: "VND",
          paymentChannel: meta.paymentChannel ?? "PREPAID",
        },
      }).catch((error: unknown) => {
        if (error instanceof ApiError && error.code === "PREPAID_REQUIRED") {
          sessionStorage.setItem(
            keyFor(id),
            JSON.stringify({
              ...meta,
              attempt: undefined,
              holdToken: hold.holdToken,
              paymentChannel: "PREPAID",
              prepaidRequired: true,
            }),
          );
          const current = useBookingDraftStore.getState().draft;
          if (current?.sessionId === id)
            useBookingDraftStore
              .getState()
              .setDraft({ ...current, bookingAttemptKey: crypto.randomUUID() });
          throw error;
        }
        // A definitive price/coupon rejection created no booking; edits must get a fresh attempt key.
        if (
          error instanceof ApiError &&
          (error.status === 400 ||
            error.status === 422 ||
            error.code.includes("PRICE"))
        ) {
          sessionStorage.setItem(
            keyFor(id),
            JSON.stringify({
              ...meta,
              attempt,
              holdRequest,
              holdToken: hold.holdToken,
              couponRejected: true,
            }),
          );
        }
        throw error;
      });
      if (booking.total !== expectedTotal)
        throw new ApiError(
          "INVALID_RESPONSE",
          502,
          "Số tiền xác nhận không khớp đơn đặt vé.",
        );
      sessionStorage.setItem(
        keyFor(id),
        JSON.stringify({
          ...meta,
          holdToken: hold.holdToken,
          bookingId: booking.id,
          attempt,
        }),
      );
      return {
        bookingId: booking.id,
        bookingCode: booking.code,
        sessionId: id,
        totalVnd: booking.total,
        status:
          meta.paymentChannel === "PAY_LATER" ? "confirmed" : "pending-payment",
      };
    }),
};
