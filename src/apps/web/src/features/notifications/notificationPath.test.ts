import { expect, it, vi, beforeEach } from "vitest";
import { notificationPath } from "./notificationPath";
import { apiJson } from "@/shared/api/client";
vi.mock("@/shared/api/client", () => ({ apiJson: vi.fn() }));
const request = vi.mocked(apiJson);
const referenceId = "01a2bc67-59c5-754c-9666-86429e030193";
const item = {
  id: referenceId,
  referenceId,
  type: "BOOKING_CANCELLED",
  createdAt: "2026-12-28",
  title: "",
  body: "",
  read: true,
};
beforeEach(() => {
  request.mockReset();
});
it("opens only the matching refund for a read cancellation", async () => {
  request.mockResolvedValueOnce({
    items: [
      { bookingId: "other", id: "wrong" },
      { bookingId: referenceId, id: "right" },
    ],
  });
  expect(await notificationPath(item)).toBe("/refunds/right");
});
it("resolves the ticket code from a booking reference", async () => {
  request.mockResolvedValueOnce([{ publicCode: "TK123", status: "ISSUED" }]);
  expect(
    await notificationPath({ ...item, type: "TICKET_ISSUED", read: false }),
  ).toBe("/tickets/TK123");
});
it("opens the cancelled ticket if there is no refund", async () => {
  request.mockResolvedValueOnce({ items: [] }).mockResolvedValueOnce([
    { publicCode: "TK1", status: "ISSUED" },
    { publicCode: "TK2", status: "CANCELLED" },
  ]);
  expect(await notificationPath(item)).toBe("/tickets/TK2");
});
it("keeps operators in the operator portal", async () => {
  expect(await notificationPath(item, true)).toBe("/operator/refund-requests");
  expect(request).not.toHaveBeenCalled();
});

it("uses a stored booking ID directly for payment notifications", async () => {
  request.mockResolvedValueOnce([{ publicCode: "TK123", status: "ISSUED" }]);
  expect(
    await notificationPath({
      ...item,
      type: "PAYMENT_SUCCEEDED",
      referenceType: "Booking",
    }),
  ).toBe("/tickets/TK123");
  expect(request).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[0][0]).toBe(
    `/api/v1/bookings/${referenceId}/tickets`,
  );
});
