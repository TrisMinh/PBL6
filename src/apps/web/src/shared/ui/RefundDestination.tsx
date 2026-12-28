import { useState, type ReactElement, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { apiJson } from "@/shared/api/client";
import { readApiSession } from "@/shared/api/session";
import "./RefundDestination.css";

const details = z.object({
  destination: z
    .object({
      bankBin: z.string(),
      bankName: z.string(),
      accountNumber: z.string(),
      accountHolder: z.string(),
    })
    .nullable(),
  version: z.guid().nullable(),
  approved: z.boolean(),
});
const saved = z.object({ saved: z.literal(true) });
export function RefundDestination({
  id,
  admin = false,
  children,
}: {
  id: string;
  admin?: boolean;
  children?: ReactNode;
}): ReactElement {
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const base = "/api/v1/" + (admin ? "admin/" : "") + "refunds/" + id;
  const info = useQuery({
    queryKey: ["refund-destination", readApiSession()?.user.id, base],
    queryFn: ({ signal }) =>
      apiJson(base + "/destination", details, { signal }),
    refetchOnWindowFocus: false,
    gcTime: 0,
    retry: false,
    refetchInterval: (q) =>
      !q.state.data?.approved &&
      !editing &&
      (!admin || !q.state.data?.destination)
        ? 10000
        : false,
  });
  const current = info.data;
  const action = useMutation({
    mutationFn: async (form: FormData | null) => {
      const version = current?.version;
      if (!admin && form) {
        const holder = String(form.get("accountHolder")).trim();
        if (holder.length < 2 || !/\p{L}/u.test(holder)) throw new Error();
        return apiJson(base + "/destination", saved, {
          method: "PUT",
          body: {
            version,
            bankBin: form.get("bankBin"),
            accountNumber: form.get("accountNumber"),
            accountHolder: holder,
          },
        });
      }
      return apiJson(base + "/approve", saved, {
        method: "PUT",
        body: { version },
      });
    },
    onSuccess: async () => {
      setEditing(false);
      setMessage("");
      await info.refetch();
    },
    onError: async () => {
      setEditing(false);
      setMessage(
        admin
          ? "Chưa duyệt được. Hãy kiểm tra lại thông tin mới nhất của khách."
          : "Chưa lưu được. Kiểm tra lại thông tin mới nhất trước khi thử lại.",
      );
      await info.refetch();
    },
    gcTime: 0,
  });
  const dest = current?.destination;
  return (
    <section
      className={admin ? "refund-bank" : "refund-bank refund-bank--inline"}
    >
      {admin && <h2>Tài khoản nhận tiền hoàn</h2>}
      {info.isError ? (
        <button type="button" onClick={() => void info.refetch()}>
          Tải lại thông tin nhận tiền
        </button>
      ) : !current ? (
        <p>Đang tải thông tin…</p>
      ) : (
        <>
          {dest && !editing && (
            <div className="refund-bank__summary">
              <strong>
                {dest.bankName} · {dest.accountNumber}
              </strong>
              <span>{dest.accountHolder}</span>
            </div>
          )}
          {current.approved ? (
            <>
              <p>
                Đã duyệt thông tin nhận tiền.{" "}
                {admin
                  ? "Chuyển khoản thủ công và đối chiếu chứng từ trước khi xác nhận."
                  : "BLUE sẽ thông báo khi đã chuyển tiền."}
              </p>
              {children}
            </>
          ) : admin ? (
            dest ? (
              <>
                <p>
                  Đối chiếu người nhận với chứng từ thanh toán. Sau khi duyệt,
                  khách không thể đổi tài khoản.
                </p>
                <button
                  type="button"
                  disabled={action.isPending}
                  onClick={() => action.mutate(null)}
                >
                  Duyệt thông tin nhận tiền
                </button>
              </>
            ) : (
              <p>Đang chờ khách cung cấp tài khoản nhận tiền.</p>
            )
          ) : !dest && !editing ? (
            <button type="button" onClick={() => setEditing(true)}>
              Bổ sung tài khoản nhận tiền
            </button>
          ) : dest && !editing ? (
            <>
              <p>Đang chờ duyệt.</p>
              <button
                type="button"
                onClick={() => {
                  setEditing(true);
                  setMessage("");
                }}
              >
                Sửa tài khoản
              </button>
            </>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                action.mutate(new FormData(event.currentTarget));
              }}
            >
              <BankFields dest={dest} disabled={action.isPending} />
              <button disabled={action.isPending} type="submit">
                Lưu thông tin nhận tiền
              </button>
              {editing && (
                <button
                  type="button"
                  disabled={action.isPending}
                  onClick={() => setEditing(false)}
                >
                  Bỏ qua
                </button>
              )}
            </form>
          )}
        </>
      )}
      {message && <p role="alert">{message}</p>}
    </section>
  );
}

export function BankFields({
  dest,
  disabled,
}: {
  dest?: z.infer<typeof details>["destination"];
  disabled: boolean;
}): ReactElement {
  const bankList = useQuery({
    queryKey: ["refund-banks"],
    queryFn: ({ signal }) =>
      apiJson("/api/v1/refunds/banks", z.record(z.string(), z.string()), {
        signal,
      }),
    staleTime: 3600000,
  });
  return (
    <fieldset className="blue-bank-fields" disabled={disabled}>
      <legend>Tài khoản nhận tiền hoàn</legend>
      <label>
        Ngân hàng
        <select required name="bankBin" defaultValue={dest?.bankBin ?? ""}>
          <option value="">Chọn ngân hàng</option>
          {Object.entries(bankList.data ?? {})
            .sort((a, b) => a[1].localeCompare(b[1]))
            .map(([bin, name]) => (
              <option key={bin} value={bin}>
                {name}
              </option>
            ))}
        </select>
      </label>
      {bankList.isError && (
        <button type="button" onClick={() => void bankList.refetch()}>
          Tải lại danh sách ngân hàng
        </button>
      )}
      <label>
        Số tài khoản
        <input
          name="accountNumber"
          required
          inputMode="numeric"
          autoComplete="off"
          pattern="[0-9]{4,24}"
          maxLength={24}
          title="Nhập từ 4 đến 24 chữ số"
          placeholder="Số tài khoản"
        />
      </label>
      <label>
        Tên chủ tài khoản
        <input
          required
          name="accountHolder"
          defaultValue={dest?.accountHolder}
          pattern={String.raw`.*[A-Za-zÀ-ỹ].*`}
          minLength={2}
          maxLength={100}
          placeholder="Tên trên tài khoản"
        />
      </label>
    </fieldset>
  );
}
