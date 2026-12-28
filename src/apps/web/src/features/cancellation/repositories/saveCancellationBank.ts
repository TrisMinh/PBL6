import { z } from "zod";
import { apiJson } from "@/shared/api/client";
import { pageOf } from "@/shared/api/contracts";
import { refundSchema, isRefundPending } from "../schemas/liveRefund";
import type { Refund } from "../types/cancellation";

// Payment receives the cancellation asynchronously. Never attach bank details
// to a previous refund on the same booking or retry the cancellation itself.
export async function saveCancellationBank(
  refund: Refund,
  bank: FormData,
): Promise<void> {
  if (!refund.requestReference) return;
  try {
    const signal = AbortSignal.timeout(8000);
    for (let attempt = 0; attempt < 9; attempt++) {
      const { items } = await apiJson(
        `/api/v1/refunds?bookingId=${encodeURIComponent(refund.bookingId)}`,
        pageOf(refundSchema),
        { signal },
      );
      const target = items.find(
        (r) =>
          r.refundReference === refund.requestReference &&
          r.bookingId === refund.bookingId,
      );
      if (target) {
        if (
          !isRefundPending(target.status) ||
          target.amount !== refund.amountVnd
        )
          return;
        await apiJson(
          `/api/v1/refunds/${target.id}/destination`,
          z.object({ saved: z.literal(true) }),
          {
            method: "PUT",
            signal,
            body: {
              version: null,
              bankBin: bank.get("bankBin"),
              accountNumber: bank.get("accountNumber"),
              accountHolder: String(bank.get("accountHolder")).trim(),
            },
          },
        );
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 650));
    }
  } catch {
    // Cancellation is final. The status card reads the saved destination
    // and allows completion there if payment was delayed or offline.
  }
}
