import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouteStopForm } from "./AddRouteStopModal";
import { routeInputSchema } from "./routes.schema";
import { CREATE_ROUTE_SAMPLE as sample } from "./createRouteDraft";
const existingStop = {
  id: "draft-1",
  name: "Văn phòng Lăng Cô",
  address: "12 Lạc Long Quân",
  kind: "both" as const,
  km: 60,
  offsetMinutes: 90,
  stopId: "01934000-0000-7000-8000-000000000001",
};

describe("Route stop form", () => {
  it("opens with empty inputs and adds the entered location, distance and time", async () => {
    const onSave = vi.fn();
    const user = userEvent.setup();
    render(
      <RouteStopForm
        existing={[]}
        distance={100}
        hours={2.5}
        onSave={onSave}
        onClose={vi.fn()}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Địa điểm đã lưu" }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText("Tên địa điểm")).toHaveValue("");
    await user.type(screen.getByLabelText("Tên địa điểm"), "Bến xe phía Bắc");
    await user.type(screen.getByLabelText("Địa chỉ"), "24 Lê Lợi");
    await user.type(
      screen.getByLabelText("Khoảng cách từ đầu tuyến (km)"),
      "0",
    );
    await user.type(
      screen.getByLabelText("Thời gian từ lúc xuất phát (phút)"),
      "0",
    );
    await user.click(screen.getByRole("button", { name: "Thêm điểm" }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Bến xe phía Bắc",
        address: "24 Lê Lợi",
        km: 0,
        offsetMinutes: 0,
      }),
    );
    expect(onSave.mock.calls[0][0].stopId).toBeUndefined();
  });
  it("edits name and address directly without preserving a stale saved-place reference", async () => {
    const onSave = vi.fn();
    const user = userEvent.setup();
    render(
      <RouteStopForm
        existing={[existingStop]}
        distance={100}
        hours={2.5}
        stop={existingStop}
        onSave={onSave}
        onClose={vi.fn()}
      />,
    );
    await user.clear(screen.getByLabelText("Địa chỉ"));
    await user.type(screen.getByLabelText("Địa chỉ"), "18 Lạc Long Quân");
    await user.click(screen.getByRole("button", { name: "Lưu điểm" }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        id: existingStop.id,
        name: existingStop.name,
        address: "18 Lạc Long Quân",
        km: 60,
        offsetMinutes: 90,
      }),
    );
    expect(onSave.mock.calls[0][0].stopId).toBeUndefined();
  });
  it("rejects duplicate points on the current route", async () => {
    const onSave = vi.fn();
    const user = userEvent.setup();
    render(
      <RouteStopForm
        existing={[existingStop]}
        distance={100}
        hours={2.5}
        onSave={onSave}
        onClose={vi.fn()}
      />,
    );
    await user.type(screen.getByLabelText("Tên địa điểm"), existingStop.name);
    await user.type(screen.getByLabelText("Địa chỉ"), existingStop.address);
    await user.type(
      screen.getByLabelText("Khoảng cách từ đầu tuyến (km)"),
      "60",
    );
    await user.type(
      screen.getByLabelText("Thời gian từ lúc xuất phát (phút)"),
      "90",
    );
    await user.click(screen.getByRole("button", { name: "Thêm điểm" }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Địa điểm này đã có trên tuyến",
    );
  });
  it("cancels editing without saving", async () => {
    const onSave = vi.fn();
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <RouteStopForm
        existing={[]}
        distance={100}
        hours={2.5}
        stop={existingStop}
        onSave={onSave}
        onClose={onClose}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Hủy" }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(onSave).not.toHaveBeenCalled();
  });
});
it("rejects backwards stop times and incorrect terminal distance", () => {
  const stops = sample.stops.map((stop, index) => ({
    ...stop,
    offsetMinutes: [0, 80, 50, 420][index],
  }));
  expect(routeInputSchema.safeParse({ ...sample, stops }).success).toBe(false);
  expect(routeInputSchema.safeParse({ ...sample, distance: 400 }).success).toBe(
    false,
  );
});
