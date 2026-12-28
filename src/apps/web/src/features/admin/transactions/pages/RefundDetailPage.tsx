import { RefundDestination } from "@/shared/ui/RefundDestination";
import type { ReactElement } from "react";
import { useAdminRefund } from "../hooks/useTransactionData";
import { RefundFacts } from "../components/TransactionFacts";
import { TransactionDetail } from "./TransactionDetail";
import { RefundTransferForm } from "../components/RefundTransferForm";

export function RefundDetailPage({
  refundId,
}: {
  refundId: string;
}): ReactElement {
  const result = useAdminRefund(refundId);
  return (
    <TransactionDetail resource="refunds" result={result}>
      {result.data && (
        <RefundFacts refund={result.data}>
          {result.data?.live?.provider === "SEPAY" &&
            ["queued", "processing"].includes(result.data.status) && (
              <RefundDestination key={refundId} id={refundId} admin>
                <RefundTransferForm refund={result.data} />
              </RefundDestination>
            )}
        </RefundFacts>
      )}
      {result.data?.transferReference && (
        <p>
          Mã chuyển khoản hoàn tiền ·{" "}
          <strong>{result.data.transferReference}</strong>
        </p>
      )}
    </TransactionDetail>
  );
}
