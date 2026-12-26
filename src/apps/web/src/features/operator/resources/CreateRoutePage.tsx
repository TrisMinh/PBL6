import { Toast } from "@/shared/ui/Toast/Toast";
import { displayCode } from "../components/displayCode";
import { AddRouteStopModal } from "./AddRouteStopModal";

import { useRef, useState, type ReactElement, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { OperatorSidebar } from "../components/OperatorSidebar";
import { Button } from "@/shared/ui/Button/Button";

import {
  routeInputSchema,
  STOP_KIND,
  type RouteStop,
  type OperatorRoute,
} from "./routes.schema";
import { saveOperatorRoute } from "./routesRepository";
import {
  emptyCreateRouteDraft,
  readSavedCreateRouteDraft,
  draftFromExistingRoute,
  saveCreateRouteDraft,
  CREATE_ROUTE_DRAFT_KEY,
  type CreateRouteDraft,
} from "./createRouteDraft";
import "../schedule/SchedulePage.css";
import "./RouteManagementPage.css";
import "./CreateRoutePage.css";

function RouteField({
  label,
  value,
  type = "text",
  maxLength,
  disabled,
  onChange,
}: {
  label: string;
  value: string | number;
  type?: string;
  maxLength?: number;
  disabled?: boolean;
  onChange: (value: string) => void;
}): ReactElement {
  return (
    <label className="operator-new-route__field">
      <span>{label}</span>
      <input
        aria-label={label}
        disabled={disabled}
        type={type}
        step={type === "number" ? "any" : undefined}
        min={type === "number" ? 0 : undefined}
        maxLength={maxLength}
        value={type === "number" && value === 0 ? "" : value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function CreateRoutePage({
  route,
  returnTo = "/operator/routes",
}: { route?: OperatorRoute; returnTo?: string } = {}): ReactElement {
  const [draft, setDraft] = useState(() =>
      route ? draftFromExistingRoute(route) : emptyCreateRouteDraft(),
    ),
    [message, setMessage] = useState(""),
    [draftSaved, setDraftSaved] = useState<boolean | null>(null),
    [errors, setErrors] = useState<string[]>([]);
  const [savedDraft, setSavedDraft] = useState(() =>
    route ? null : readSavedCreateRouteDraft(),
  );
  const [stopEditor, setStopEditor] = useState<{ stop?: RouteStop } | null>(
    null,
  );
  const navigate = useNavigate(),
    client = useQueryClient();
  const lock = useRef(false);
  const mutation = useMutation({
    mutationFn: (input: CreateRouteDraft) => saveOperatorRoute(input, !route),
    onSuccess: (saved) => {
      client.setQueryData<OperatorRoute[]>(
        ["operator", "resource-routes"],
        (old) =>
          old?.some((item) => item.id === saved.id)
            ? old.map((item) => (item.id === saved.id ? saved : item))
            : [...(old ?? []), saved],
      );
      try {
        if (!route) sessionStorage.removeItem(CREATE_ROUTE_DRAFT_KEY);
      } catch {
        /* Route creation has already succeeded. */
      }
      void navigate(
        `/operator/routes?route=${encodeURIComponent(saved.id)}&status=all`,
      );
    },
    onError: (error) => {
      lock.current = false;
      setErrors([error.message]);
    },
  });
  const update = <K extends keyof CreateRouteDraft>(
    key: K,
    value: CreateRouteDraft[K],
  ): void => {
    setDraft((old) => ({ ...old, [key]: value }));
    setMessage("Có thay đổi chưa lưu");
    setErrors([]);
  };
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    if (lock.current) return;
    const parsed = routeInputSchema.safeParse({
      ...draft,
      region:
        draft.region.trim() ||
        `${draft.origin.trim()} – ${draft.destination.trim()}`,
    });
    if (!parsed.success) {
      const issues: string[] = [];
      if (
        !draft.name.trim() ||
        !draft.origin.trim() ||
        !draft.destination.trim()
      )
        issues.push("Nhập tên tuyến, điểm đầu và điểm cuối.");
      if (draft.origin === draft.destination)
        issues.push("Điểm đầu và điểm cuối phải khác nhau.");
      if (draft.stops.length < 2) issues.push("Cần ít nhất hai điểm đón/trả.");
      if (draft.stops.some((stop) => stop.km > draft.distance))
        issues.push("Khoảng cách điểm dừng không được vượt chiều dài tuyến.");
      if (!issues.length)
        issues.push(
          ...new Set(
            parsed.error.issues
              .filter((issue) => issue.code === "custom")
              .map((issue) => issue.message),
          ),
        );
      if (!issues.length)
        issues.push("Kiểm tra khoảng cách, thời lượng và thông tin điểm dừng.");
      setErrors(issues);
      return;
    }
    lock.current = true;
    setErrors([]);
    mutation.mutate({ ...draft, ...parsed.data });
  };
  return (
    <div className="operator-schedule operator-routes operator-new-route">
      <OperatorSidebar />
      <main className="operator-schedule__main">
        <header className="operator-schedule__header">
          <h1>
            {route
              ? `Chỉnh sửa tuyến ${displayCode(route.id, "TU")}`
              : "Tạo tuyến mới"}
          </h1>
          <Link to={returnTo} className="operator-new-route__back">
            ← Quản lý tuyến
          </Link>
        </header>
        {savedDraft && (
          <section
            className="operator-new-route__panel"
            aria-label="Bản nháp đã lưu"
          >
            <p>Bạn có bản nháp tuyến chưa hoàn tất.</p>
            <Button
              type="button"
              onClick={() => {
                setDraft({
                  ...savedDraft,
                  id: savedDraft.id || crypto.randomUUID(),
                });
                setSavedDraft(null);
                setErrors([]);
              }}
            >
              Tiếp tục bản nháp
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setDraft(emptyCreateRouteDraft());
                setSavedDraft(null);
                setErrors([]);
                try {
                  sessionStorage.removeItem(CREATE_ROUTE_DRAFT_KEY);
                } catch {
                  /* Continue with an empty form. */
                }
              }}
            >
              Tạo mới
            </Button>
          </section>
        )}
        <form onSubmit={submit}>
          <div className="operator-new-route__top">
            <section className="operator-new-route__panel operator-new-route__basic">
              <h2>Thông tin tuyến</h2>
              <p>Khai báo thông tin cơ bản trước khi thêm các điểm dừng.</p>
              <div className="operator-new-route__basic-fields">
                <RouteField
                  label="TÊN TUYẾN"
                  value={draft.name}
                  maxLength={100}
                  onChange={(value) => update("name", value)}
                />
                <div className="operator-new-route__two">
                  <RouteField
                    label="NƠI ĐI"
                    value={draft.origin}
                    maxLength={80}
                    onChange={(value) => update("origin", value)}
                  />
                  <RouteField
                    label="NƠI ĐẾN"
                    value={draft.destination}
                    maxLength={80}
                    onChange={(value) => update("destination", value)}
                  />
                </div>
                <div className="operator-new-route__two">
                  <RouteField
                    label="KHOẢNG CÁCH (km)"
                    type="number"
                    value={draft.distance}
                    onChange={(value) => update("distance", Number(value))}
                  />
                  <RouteField
                    label="THỜI LƯỢNG (giờ)"
                    type="number"
                    value={draft.hours}
                    onChange={(value) => update("hours", Number(value))}
                  />
                </div>
              </div>
            </section>
            <section className="operator-new-route__panel operator-new-route__stop-editor">
              <h2>Điểm đón/trả trên tuyến</h2>
              <p>Khai báo các điểm đón/trả theo chiều nơi đi → nơi đến.</p>
              {!draft.stops.length && (
                <p className="operator-new-route__empty">
                  Chưa có điểm đón/trả. Thêm điểm xuất phát, điểm đến và các
                  điểm trung gian nếu có.
                </p>
              )}
              <ol className="operator-new-route__stops">
                {draft.stops.map((stop, index) => (
                  <li key={stop.id}>
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <button
                      type="button"
                      className="operator-new-route__stop-info"
                      aria-label={`Chỉnh sửa ${stop.name}`}
                      onClick={() => setStopEditor({ stop })}
                    >
                      <strong>{stop.name}</strong>
                      <small>{stop.address}</small>
                      <em>{STOP_KIND[stop.kind]}</em>
                      <small>
                        {stop.km} km · Sau{" "}
                        {stop.offsetMinutes ??
                          Math.round(
                            (stop.km / draft.distance) * draft.hours * 60,
                          )}{" "}
                        phút
                      </small>
                    </button>
                    <button
                      type="button"
                      className="operator-new-route__remove"
                      aria-label={`Xóa ${stop.name}`}
                      onClick={() =>
                        update(
                          "stops",
                          draft.stops.filter((item) => item.id !== stop.id),
                        )
                      }
                    >
                      Xóa
                    </button>
                  </li>
                ))}
              </ol>
              <Button
                type="button"
                variant="secondary"
                disabled={draft.stops.length >= 30}
                className="operator-new-route__add"
                onClick={() => setStopEditor({})}
              >
                + Thêm điểm đón/trả
              </Button>
            </section>
          </div>
          <section className="operator-new-route__panel operator-new-route__operations">
            <h2>Thiết lập vận hành</h2>
            <p>Xác định cách tuyến được sử dụng khi tạo chuyến.</p>
            <div className="operator-new-route__two">
              <label className="operator-new-route__field">
                <span>TRẠNG THÁI TUYẾN</span>
                <select
                  aria-label="Trạng thái tuyến"
                  value={draft.status}
                  onChange={(e) =>
                    update(
                      "status",
                      e.target.value as CreateRouteDraft["status"],
                    )
                  }
                >
                  <option value="active">Đang khai thác</option>
                  <option value="paused">Tạm ngừng</option>
                </select>
              </label>
              <label className="operator-new-route__field">
                <span>CHIỀU KHAI THÁC</span>
                <select
                  aria-label="Chiều khai thác"
                  value={draft.direction}
                  onChange={(e) =>
                    update(
                      "direction",
                      e.target.value as CreateRouteDraft["direction"],
                    )
                  }
                >
                  <option value="both">Hai chiều</option>
                  <option value="one-way">Một chiều</option>
                </select>
              </label>
            </div>
            <label className="operator-new-route__field operator-new-route__note">
              <span>GHI CHÚ NỘI BỘ</span>
              <textarea
                aria-label="Ghi chú nội bộ"
                placeholder="Nhập lưu ý dành cho nhân viên vận hành tuyến..."
                value={draft.note}
                maxLength={2000}
                onChange={(e) => update("note", e.target.value)}
              />
            </label>
            <p className="operator-new-route__hint">
              Các thiết lập này được áp dụng cho những chuyến mới tạo từ tuyến.
            </p>
          </section>
          {errors.length > 0 && (
            <ul role="alert" className="operator-new-route__errors">
              {errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          )}
          {message && (
            <p role="status" className="operator-new-route__message">
              {message}
            </p>
          )}
          {draftSaved !== null && (
            <Toast
              tone={draftSaved ? "success" : "error"}
              message={
                draftSaved
                  ? "Đã lưu nháp trong tab này."
                  : "Không lưu được nháp. Kiểm tra quyền lưu trữ trình duyệt."
              }
              onClose={() => setDraftSaved(null)}
            />
          )}
          <footer className="operator-new-route__actions">
            <Link to={returnTo}>Hủy</Link>
            {!route && (
              <Button
                type="button"
                variant="secondary"
                disabled={mutation.isPending}
                onClick={() => setDraftSaved(saveCreateRouteDraft(draft))}
              >
                Lưu nháp
              </Button>
            )}
            <Button type="submit" isLoading={mutation.isPending}>
              {route ? "Lưu thay đổi" : "Tạo tuyến"}
            </Button>
          </footer>
        </form>
        <AddRouteStopModal
          open={!!stopEditor}
          onOpenChange={(value) => {
            if (!value) setStopEditor(null);
          }}
          origin={draft.origin}
          destination={draft.destination}
          distance={draft.distance}
          hours={draft.hours}
          stops={draft.stops}
          stop={stopEditor?.stop}
          onAdd={(stop) => {
            const next = stopEditor?.stop
              ? draft.stops.map((item) => (item.id === stop.id ? stop : item))
              : [...draft.stops, stop];
            update(
              "stops",
              [...next].sort(
                (a, b) =>
                  a.km - b.km ||
                  (a.offsetMinutes ?? 0) - (b.offsetMinutes ?? 0),
              ),
            );
            setStopEditor(null);
          }}
        />
      </main>
    </div>
  );
}
