import type { ReactElement, ReactNode } from "react";

import "./StatusBadge.css";

export type StatusTone = "info" | "neutral" | "success" | "warning" | "error";

const tones: Readonly<Record<string, StatusTone>> = {
  success: "success",
  succeeded: "success",
  sent: "success",
  failed: "error",
  interrupted: "error",
  locked: "error",
  disabled: "error",
  suspended: "warning",
  paused: "warning",
  maintenance: "warning",
  uncollected: "warning",
  queued: "warning",
  requested: "warning",
  "pending-payment": "warning",
  "pending-verification": "warning",
  "refund-pending": "warning",
  "awaiting-refund": "warning",
  "partially-refunded": "info",
  active: "success",
  available: "success",
  confirmed: "success",
  paid: "success",
  boarding: "success",
  completed: "success",
  "checked-in": "success",
  pending: "warning",
  unpaid: "warning",
  invited: "warning",
  draft: "warning",
  waiting: "warning",
  processing: "info",
  scheduled: "info",
  running: "info",
  departed: "info",
  departing: "info",
  refunded: "success",
  collected: "success",
  review: "warning",
  "needs-update": "warning",
  "awaiting-departure": "warning",
  arrived: "success",
  issued: "success",
  "in-transit": "info",
  cancelled: "error",
  conflict: "error",
  exception: "error",
  rejected: "error",
};

export interface StatusBadgeProps {
  children: ReactNode;
  tone?: StatusTone;
  state?: string;
  className?: string;
}

export function StatusBadge({
  children,
  state = "",
  tone = tones[state.toLowerCase().replaceAll("_", "-")] ?? "neutral",
  className = "",
}: StatusBadgeProps): ReactElement {
  return (
    <span
      className={["status-badge", `status-badge--${tone}`, className]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </span>
  );
}
