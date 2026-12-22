import type { ReactElement, ReactNode } from "react";
import { StatusBadge } from "@/shared/ui/StatusBadge/StatusBadge";
import "./OperatorStatusBadge.css";

export function OperatorStatusBadge({
  state,
  children,
}: {
  state: string;
  children: ReactNode;
}): ReactElement {
  return (
    <StatusBadge className="operator-status-badge" state={state}>
      {children}
    </StatusBadge>
  );
}
