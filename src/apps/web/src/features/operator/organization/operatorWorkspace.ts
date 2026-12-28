import { z } from "zod";
import { isMockApi } from "@/shared/api/config";
import {
  rows,
  request,
  metadata,
  saveMetadata,
  localDateTime,
} from "../liveOriginalApi";

export const memberRoles = {
  owner: "Quản trị nhà xe",
  dispatcher: "Xếp lịch",
  accountant: "Kế toán",
  support: "Điều hành",
  driver: "Tài xế",
} as const;
export const memberStates = {
  active: "Đang hoạt động",
  invited: "Chờ chấp nhận",
  suspended: "Tạm ngưng",
} as const;
const role = z.enum(["owner", "dispatcher", "accountant", "support", "driver"]);
export const memberInputSchema = z.object({
  name: z.string().trim().min(2, "Nhập họ tên ít nhất 2 ký tự").max(100),
  email: z.email("Email không hợp lệ").trim().toLowerCase(),
  phone: z
    .string()
    .regex(/^0\d{9}$/, "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0"),
  role,
});
export type MemberInput = z.infer<typeof memberInputSchema>;
export type WorkspaceMember = MemberInput & {
  id: string;
  status: keyof typeof memberStates;
  invitationSent?: boolean;
};
const organizationPhoneSchema = z
  .string()
  .trim()
  .regex(
    /^(?:0|\+84)\d{9}$/,
    "Nhập 10 chữ số bắt đầu bằng 0 hoặc +84 theo sau bởi 9 chữ số.",
  );
export const organizationSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Nhập tên nhà xe ít nhất 2 ký tự.")
      .max(100, "Tên nhà xe tối đa 100 ký tự."),
    code: z.string(),
    email: z
      .string()
      .trim()
      .pipe(z.email("Nhập email hợp lệ, ví dụ lienhe@nhaxe.vn.")),
    phone: organizationPhoneSchema,
    additionalPhones: z.array(organizationPhoneSchema).optional(),
    address: z
      .string()
      .trim()
      .min(5, "Nhập địa chỉ ít nhất 5 ký tự.")
      .max(250, "Địa chỉ tối đa 250 ký tự."),
    taxCode: z
      .string()
      .trim()
      .regex(
        /^\d{10}(?:\d{3})?$/,
        "Nhập mã số thuế gồm đúng 10 hoặc 13 chữ số.",
      ),
    allowPayLater: z.boolean(),
    logoUrl: z.string().optional(),
  })
  .superRefine(({ phone, additionalPhones = [] }, context) => {
    const phoneKey = (number: string): string => number.replace(/^\+84/, "0");
    const seen = new Set([phoneKey(phone)]);
    additionalPhones.forEach((number, index) => {
      const key = phoneKey(number);
      if (seen.has(key)) {
        context.addIssue({
          code: "custom",
          path: ["additionalPhones", index],
          message: "Số này đã có trong hồ sơ.",
        });
      }
      seen.add(key);
    });
  });
const settlementReceiptSchema = z.object({
  reference: z.string(),
  amount: z.int().positive(),
  currency: z.string().length(3),
  settlementVersion: z.int().nonnegative(),
  confirmedAt: z.iso.datetime({ offset: true }),
});
type SettlementReceipt = z.infer<typeof settlementReceiptSchema>;

export type Settlement = {
  code: string;
  bookingCode: string;
  route: string;
  date: string;
  gross: number;
  refunds: number;
  commission: number;
  status: "paid" | "pending" | "review" | "refunded" | "excluded";
  currency?: string;
  version?: number;
  receipt?: SettlementReceipt;
  reference: string;
  net?: number;
};
type Workspace = {
  organization: z.infer<typeof organizationSchema>;
  members: WorkspaceMember[];
  settlements: Settlement[];
};
export const emptyWorkspace: Workspace = {
  organization: {
    name: "",
    code: "",
    email: "",
    phone: "",
    address: "",
    taxCode: "",
    allowPayLater: false,
  },
  members: [],
  settlements: [],
};
const roles: Record<string, string> = {
  owner: "OPERATOR_ADMIN",
  dispatcher: "OPERATOR_SCHEDULER",
  accountant: "OPERATOR_FINANCE",
  support: "OPERATOR_OPERATIONS",
  driver: "DRIVER",
};
export async function readWorkspace(): Promise<Workspace> {
  const [org, staff, extra] = await Promise.all([
    request("/api/v1/operator/organization"),
    rows("/api/v1/operator/staff"),
    metadata("organization"),
  ]);
  const m = extra[org.id] ?? {};
  return {
    organization: {
      name: org.name,
      code: org.code,
      email: org.contactEmail ?? "",
      phone: org.contactPhone ?? "",
      additionalPhones: Array.isArray(m.additionalPhones)
        ? m.additionalPhones.filter(
            (number: unknown): number is string => typeof number === "string",
          )
        : [],
      address: m.address ?? "",
      taxCode: m.taxCode ?? m.taxId ?? "",
      allowPayLater: org.allowPayLater,
      logoUrl: m.logoUrl ?? "",
    },
    members: staff
      .filter((v) =>
        Object.values(roles).some((role) => v.roleCodes.includes(role)),
      )
      .map((v) => ({
        id: v.id,
        name: m.members?.[v.id]?.name ?? v.fullName,
        email: v.email,
        phone: m.members?.[v.id]?.phone ?? v.phone,
        role: (Object.keys(roles).find((r) => v.roleCodes.includes(roles[r])) ??
          "support") as WorkspaceMember["role"],
        status:
          v.status !== "ACTIVE"
            ? "suspended"
            : v.pendingInvitation
              ? "invited"
              : "active",
      })),
    settlements: [],
  };
}
export async function getSettlements(
  signal?: AbortSignal,
): Promise<Settlement[]> {
  const [values, bookings] = await Promise.all([
    rows(
      isMockApi
        ? "/api/v1/operator/settlements"
        : "/api/v1/operator/settlements?export=true",
      signal,
    ),
    rows(
      isMockApi
        ? "/api/v1/operator/bookings"
        : "/api/v1/operator/bookings?settlementReferences=true",
      signal,
    ).catch((error: unknown) => {
      if (signal?.aborted) throw error;
      // Booking codes enrich the list. Payment data remains available without them.
      return [];
    }),
  ]);
  const byId = new Map(bookings.map((booking) => [booking.id, booking]));
  return values.map((value) => {
    const booking = byId.get(value.bookingId);
    const createdAt = value.createdAt ?? booking?.createdAt;
    const receipt =
      value.receipt == null
        ? undefined
        : settlementReceiptSchema.parse(value.receipt);
    const pending =
      value.paymentChannel === "PREPAID" &&
      value.collectionStatus === "COLLECTED" &&
      value.operatorNet > 0;
    return {
      code: value.id,
      bookingCode: booking?.code ?? value.bookingId,
      route: "",
      date: createdAt ? localDateTime(createdAt).slice(0, 10) : "",
      gross: value.originalAmount ?? value.grossAmount,
      refunds: value.refundAmount ?? 0,
      commission: value.commissionAmount,
      net: value.operatorNet,
      currency: value.currency,
      version: value.rowVersion,
      status: receipt
        ? pending &&
          receipt.settlementVersion === value.rowVersion &&
          receipt.currency === value.currency &&
          receipt.amount === value.operatorNet
          ? "paid"
          : "review"
        : pending
          ? "pending"
          : value.collectionStatus === "REFUNDED"
            ? "refunded"
            : "excluded",
      reference: receipt?.reference ?? "",
      receipt,
    };
  });
}

export async function confirmSettlementReceipt(
  settlement: Settlement,
  reference: string,
  amount: number,
): Promise<SettlementReceipt> {
  const response = await request(
    `/api/v1/operator/settlements/${settlement.code}/receipt`,
    "PUT",
    {
      reference,
      amount,
      currency: settlement.currency,
      expectedVersion: settlement.version,
    },
  );
  return settlementReceiptSchema.parse(response);
}

export async function saveOrganization(
  input: Workspace["organization"],
): Promise<void> {
  const value = organizationSchema.parse(input);
  const org = await request("/api/v1/operator/organization");
  await request("/api/v1/operator/organization", "PATCH", {
    code: value.code,
    name: value.name,
    contactEmail: value.email,
    contactPhone: value.phone,
    allowPayLater: value.allowPayLater,
    expectedVersion: org.rowVersion,
  });
  await saveMetadata("organization", org.id, {
    ...(await metadata("organization"))[org.id],
    address: value.address,
    taxCode: value.taxCode,
    additionalPhones: value.additionalPhones ?? [],
    logoUrl: value.logoUrl ?? "",
  });
}
export async function resendInvitation(id: string): Promise<boolean> {
  const response = await request(
    `/api/v1/operator/staff/${id}/invite`,
    "POST",
    {},
  );
  return response.invitationSent !== false;
}

export async function saveMember(
  input: MemberInput,
  id?: string,
): Promise<WorkspaceMember> {
  const value = memberInputSchema.parse(input);
  const members = await rows("/api/v1/operator/staff");
  const member = id
    ? members.find((v) => v.id === id)
    : await request("/api/v1/operator/staff", "POST", {
        fullName: value.name,
        email: value.email,
        phone: value.phone,
        role: roles[value.role],
      });
  if (!member) throw Error("Không tìm thấy thành viên.");
  if (id)
    await request(`/api/v1/operator/staff/${id}`, "PATCH", {
      role: roles[value.role],
      status: member.status,
      expectedVersion: member.rowVersion,
    });
  if (id) {
    const org = await request("/api/v1/operator/organization"),
      m = (await metadata("organization"))[org.id] ?? {};
    await saveMetadata("organization", org.id, {
      ...m,
      members: { ...m.members, [member.id]: value },
    });
  }
  return {
    ...value,
    id: member.id,
    status: !id
      ? "invited"
      : member.status === "ACTIVE"
        ? "active"
        : "suspended",
    invitationSent: !id && member.invitationSent !== false,
  };
}
export async function setMemberStatus(
  id: string,
  state: WorkspaceMember["status"],
): Promise<void> {
  const members = await rows("/api/v1/operator/staff");
  const member = members.find((v) => v.id === id);
  if (!member) throw Error("Không tìm thấy thành viên.");
  const operatorRole = Object.values(roles).find((role) =>
    member.roleCodes.includes(role),
  );
  if (!operatorRole)
    throw Error("Tài khoản này chưa được phân vai trò nhân sự nhà xe.");
  if (
    state !== "active" &&
    member.roleCodes.includes("OPERATOR_ADMIN") &&
    members.filter(
      (v) =>
        v.status === "ACTIVE" &&
        !v.pendingInvitation &&
        v.roleCodes.includes("OPERATOR_ADMIN"),
    ).length <= 1
  ) {
    throw Error(
      "Không thể tạm ngưng quản trị viên cuối cùng. Cần giữ ít nhất một quản trị viên đang hoạt động.",
    );
  }
  await request(`/api/v1/operator/staff/${id}`, "PATCH", {
    role: operatorRole,
    status: state === "active" ? "ACTIVE" : "SUSPENDED",
    expectedVersion: member.rowVersion,
  });
}
export function settlementTotals(items: Settlement[]): {
  gross: number;
  refunds: number;
  commission: number;
  net: number;
} {
  const total = items.reduce(
    (sum, row) => ({
      gross: sum.gross + row.gross,
      refunds: sum.refunds + row.refunds,
      commission: sum.commission + row.commission,
      net: sum.net + (row.net ?? row.gross - row.refunds - row.commission),
    }),
    { gross: 0, refunds: 0, commission: 0, net: 0 },
  );
  return total;
}
export function settlementCsv(items: Settlement[]): string {
  const cell = (value: string | number): string => {
    const safe =
      typeof value === "string" && /^[=+@\-\t\r\n]/.test(value)
        ? `'${value}`
        : String(value);
    return `"${safe.replaceAll('"', '""')}"`;
  };
  return (
    "\uFEFF" +
    [
      [
        "Mã đối soát",
        "Mã đặt vé",
        "Tuyến",
        "Ngày",
        "Doanh thu",
        "Hoàn tiền",
        "Hoa hồng",
        "Phải trả nhà xe",
        "Tiền tệ",
        "Trạng thái",
        "Tham chiếu",
      ],
      ...items.map((r) => [
        r.code,
        r.bookingCode,
        r.route,
        r.date,
        r.gross,
        r.refunds,
        r.commission,
        r.net ?? r.gross - r.refunds - r.commission,
        r.currency ?? "VND",
        r.status,
        r.reference,
      ]),
    ]
      .map((row) => row.map(cell).join(","))
      .join("\r\n")
  );
}
