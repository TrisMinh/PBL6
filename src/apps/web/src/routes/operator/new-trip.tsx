import { createMeta } from "@/shared/config/seo";
import type { ReactElement } from "react";
import { CreateTripPage } from "@/features/operator/create/CreateTripPage";

export function meta(): ReturnType<typeof createMeta> {
  return createMeta({
    title: "Operator — Tạo chuyến",
    description: "Tạo chuyến xe mới.",
    noIndex: true,
  });
}

export default function NewTripRoute(): ReactElement {
  return <CreateTripPage />;
}
