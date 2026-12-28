import type { TicketDetail } from "../types/ticketAccess";

export const ticketStatusLabel: Record<TicketDetail["status"], string> = {
  issued: "Đã phát hành",
  cancelled: "Đã hủy",
  refunded: "Đã hoàn tiền",
  refund_pending: "Chờ hoàn tiền",
  checked_in: "Đã lên xe",
  used: "Đã sử dụng",
  unknown: "Chưa rõ trạng thái",
};
