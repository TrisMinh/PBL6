import { z } from "zod";
import { apiJson } from "@/shared/api/client";
import {
  paymentCheckoutPath,
  ROUTES,
  ticketPath,
} from "@/shared/config/routes";
import type { NotificationItem } from "./notificationsApi";

export async function notificationPath(
  item: NotificationItem,
  operator = false,
): Promise<string> {
  if (operator)
    return item.type === "BOOKING_CANCELLED"
      ? "/operator/refund-requests"
      : "/operator/bookings";
  if (item.type === "USER_REGISTERED") return ROUTES.accountProfile;
  const ref = z.guid().safeParse(item.referenceId);
  if (!ref.success) return ROUTES.accountTickets;
  const id =
    item.type === "PAYMENT_SUCCEEDED" && item.referenceType !== "Booking"
      ? (
          await apiJson(
            `/api/v1/payments/${ref.data}`,
            z.object({ bookingId: z.guid() }),
          )
        ).bookingId
      : ref.data;
  if (item.type === "BOOKING_CANCELLED") {
    const refunds = await apiJson(
      `/api/v1/refunds?bookingId=${id}`,
      z.object({
        items: z.array(
          z.object({
            id: z.guid(),
            bookingId: z.guid(),
            createdAt: z.string().nullish(),
          }),
        ),
      }),
    ).catch(() => null);
    const matches = refunds?.items.filter((r) => r.bookingId === id) ?? [];
    if (matches.length === 1) return `/refunds/${matches[0].id}`;
    if (matches.length > 1) return ROUTES.accountTickets;
  }
  if (item.type === "BOOKING_CREATED") {
    const booking = await apiJson(
      `/api/v1/bookings/${id}`,
      z.object({
        status: z.string(),
        expiresAt: z.string().nullish(),
        paymentChannel: z.string().nullish(),
      }),
    );
    if (
      booking.status === "PENDING_PAYMENT" &&
      booking.expiresAt &&
      Date.parse(booking.expiresAt) > Date.now() &&
      booking.paymentChannel !== "PAY_LATER"
    )
      return paymentCheckoutPath(id);
  }
  const tickets = await apiJson(
    `/api/v1/bookings/${id}/tickets`,
    z.array(z.object({ publicCode: z.string().min(1), status: z.string() })),
  );
  const ticket =
    tickets.find((t) =>
      item.type === "BOOKING_CANCELLED"
        ? ["CANCELLED", "REFUNDED"].includes(t.status)
        : t.status === "ISSUED",
    ) ?? tickets[0];
  return ticket ? ticketPath(ticket.publicCode) : ROUTES.accountTickets;
}
