import * as Dialog from "@radix-ui/react-dialog";
import { useState, type ReactElement, type FormEvent } from "react";
import { Button } from "@/shared/ui/Button/Button";
import { PageState } from "@/shared/ui/PageState/PageState";
import { STOP_KIND, stopSchema, type RouteStop } from "./routes.schema";
import "./AddRouteStopModal.css";

const normalize = (text: string): string => text.trim().toLocaleLowerCase("vi");
export function RouteStopForm({
  existing,
  distance,
  hours,
  stop,
  onSave,
  onClose,
}: {
  existing: RouteStop[];
  distance: number;
  hours: number;
  stop?: RouteStop;
  onSave: (stop: RouteStop) => void;
  onClose: () => void;
}): ReactElement {
  const [name, setName] = useState(stop?.name ?? "");
  const [address, setAddress] = useState(stop?.address ?? "");
  const [km, setKm] = useState(stop ? String(stop.km) : "");
  const [minutes, setMinutes] = useState(
    stop
      ? String(
          stop.offsetMinutes ?? Math.round((stop.km / distance) * hours * 60),
        )
      : "",
  );
  const [kind, setKind] = useState<RouteStop["kind"]>(stop?.kind ?? "both");
  const [error, setError] = useState("");
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    setError("");
    const result = stopSchema.safeParse({
      id: stop?.id ?? crypto.randomUUID(),
      name,
      address,
      kind,
      km: km === "" ? -1 : Number(km),
      offsetMinutes: minutes === "" ? -1 : Number(minutes),
    });
    if (
      !result.success ||
      Number(km) > distance ||
      Number(minutes) > Math.round(hours * 60)
    ) {
      setError(
        "Kiểm tra tên, địa chỉ, khoảng cách và thời gian trong giới hạn của tuyến.",
      );
      return;
    }
    if (
      existing.some(
        (item) =>
          item.id !== stop?.id &&
          normalize(item.name) === normalize(result.data.name),
      )
    ) {
      setError("Địa điểm này đã có trên tuyến. Hãy chỉnh sửa điểm hiện có.");
      return;
    }
    onSave(result.data);
  };
  return (
    <form onSubmit={submit}>
      <div className="operator-add-stop__body">
        <div className="operator-add-stop__section">
          <label className="operator-add-stop__field">
            <span>TÊN ĐỊA ĐIỂM</span>
            <input
              aria-label="Tên địa điểm"
              required
              maxLength={100}
              placeholder="Tên bến xe hoặc văn phòng"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="operator-add-stop__field operator-add-stop__place">
            <span>ĐỊA CHỈ</span>
            <input
              aria-label="Địa chỉ"
              required
              maxLength={200}
              placeholder="Số nhà, tên đường, phường/xã, tỉnh/thành"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
            />
          </label>
        </div>
        <div className="operator-add-stop__two operator-add-stop__timing">
          <label className="operator-add-stop__field">
            <span>KHOẢNG CÁCH TỪ ĐẦU TUYẾN (km)</span>
            <input
              aria-label="Khoảng cách từ đầu tuyến (km)"
              type="number"
              required
              min={0}
              max={distance}
              step="any"
              placeholder="0"
              value={km}
              onChange={(event) => setKm(event.target.value)}
            />
          </label>
          <label className="operator-add-stop__field">
            <span>THỜI GIAN TỪ LÚC XUẤT PHÁT (phút)</span>
            <input
              aria-label="Thời gian từ lúc xuất phát (phút)"
              type="number"
              required
              min={0}
              max={Math.round(hours * 60)}
              step={1}
              placeholder="0"
              value={minutes}
              onChange={(event) => setMinutes(event.target.value)}
            />
          </label>
        </div>
        <p className="operator-add-stop__hint">
          Theo chiều nơi đi → nơi đến. Điểm xuất phát: 0 km, 0 phút. Điểm cuối:{" "}
          {distance} km, {Math.round(hours * 60)} phút.
        </p>
        <fieldset className="operator-add-stop__types">
          <legend>LOẠI ĐIỂM</legend>
          <div>
            {Object.entries(STOP_KIND).map(([value, label]) => (
              <label
                key={value}
                className={
                  kind === value
                    ? "operator-add-stop__type--selected"
                    : undefined
                }
              >
                <input
                  type="radio"
                  name="stopKind"
                  checked={kind === value}
                  onChange={() => setKind(value as RouteStop["kind"])}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="operator-add-stop__preview" aria-live="polite">
          <span>ĐIỂM ĐÓN/TRẢ TRÊN TUYẾN</span>
          <strong>{name || "Chưa nhập địa điểm"}</strong>
          <p>{address}</p>
          <p>
            {STOP_KIND[kind]} · {km === "" ? "—" : km} km · Sau{" "}
            {minutes === "" ? "—" : minutes} phút
          </p>
        </div>
        {error && (
          <p role="alert" className="operator-add-stop__error">
            {error}
          </p>
        )}
      </div>
      <footer className="operator-add-stop__actions">
        <Button type="button" variant="secondary" onClick={onClose}>
          Hủy
        </Button>
        <Button type="submit">{stop ? "Lưu điểm" : "Thêm điểm"}</Button>
      </footer>
    </form>
  );
}
export function AddRouteStopModal({
  open,
  onOpenChange,
  origin,
  destination,
  distance,
  hours,
  stops,
  stop,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  origin: string;
  destination: string;
  distance: number;
  hours: number;
  stops: RouteStop[];
  stop?: RouteStop;
  onAdd: (stop: RouteStop) => void;
}): ReactElement {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="operator-add-stop__overlay" />
        <Dialog.Content className="operator-add-stop__dialog">
          <header className="operator-add-stop__header">
            <Dialog.Title>
              {stop ? "Chỉnh sửa điểm đón/trả" : "Thêm điểm đón/trả"}
            </Dialog.Title>
            <Dialog.Description>
              Nhập địa điểm, khoảng cách, thời gian và cách phục vụ trên tuyến.
            </Dialog.Description>
            <Dialog.Close asChild>
              <button type="button" aria-label="Đóng hộp thoại điểm đón/trả">
                ×
              </button>
            </Dialog.Close>
          </header>
          {!origin.trim() ||
          !destination.trim() ||
          distance <= 0 ||
          hours <= 0 ? (
            <PageState
              title="Chưa đủ thông tin tuyến"
              description="Nhập nơi đi, nơi đến, khoảng cách và thời lượng trước khi thêm điểm."
            />
          ) : (
            <RouteStopForm
              key={stop?.id ?? "new"}
              existing={stops}
              distance={distance}
              hours={hours}
              stop={stop}
              onSave={onAdd}
              onClose={() => onOpenChange(false)}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
