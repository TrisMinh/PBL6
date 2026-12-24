import { useLocation } from "react-router";
import type { TransactionResource } from "./transactionConfig";

export function useTransactionListUrl(resource: TransactionResource) {
  const { state } = useLocation();
  const search = state?.listSearch;
  return (
    `/admin/${resource}` +
    (state?.listResource === resource &&
    typeof search === "string" &&
    search.startsWith("?")
      ? search
      : "")
  );
}
