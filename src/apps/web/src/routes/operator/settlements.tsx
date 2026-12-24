import { createMeta } from "@/shared/config/seo";
import type { ReactElement } from "react";
import { SettlementsPage } from "@/features/operator/organization/SettlementsPage";

export function meta(): ReturnType<typeof createMeta> {
  return createMeta({
    title: "Operator — Đối soát",
    description: "Đối soát doanh thu của nhà xe.",
    noIndex: true,
  });
}

export default function Route(): ReactElement {
  return <SettlementsPage />;
}
