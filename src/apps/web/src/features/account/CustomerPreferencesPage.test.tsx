import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { CustomerPreferencesPage } from "./CustomerPreferencesPage";
import { apiJson } from "@/shared/api/client";

vi.mock("@/shared/api/client", () => ({ apiJson: vi.fn() }));
vi.mock("@/shared/api/config", () => ({ isMockApi: false }));
vi.mock("@/features/auth/hooks/useMockSession", () => ({
  useMockSession: () => ({ session: { userId: "qa-settings" } }),
}));

const api = vi.mocked(apiJson);
const initial = {
  province: "Huế",
  avatar: "",
  journey: true,
  reminder: true,
  offers: true,
};
beforeEach(() => {
  api.mockReset().mockResolvedValue(initial);
});

function deferredPreferences(): {
  promise: Promise<typeof initial>;
  resolve: (value: typeof initial) => void;
} {
  let resolve!: (value: typeof initial) => void;
  const promise = new Promise<typeof initial>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

async function setup(): Promise<{
  offers: HTMLElement;
  button: HTMLElement;
  form: HTMLFormElement;
}> {
  render(
    <MemoryRouter>
      <CustomerPreferencesPage view="settings" />
    </MemoryRouter>,
  );
  const offers = screen.getByRole("switch", { name: "Tin ưu đãi" });
  await waitFor(() => expect(offers).toBeChecked());
  const button = screen.getByRole("button", { name: "Lưu tùy chọn" });
  const form = button.closest("form");
  if (!form) throw new Error("Missing settings form");
  api.mockClear();
  return { offers, button, form };
}

it("locks the whole save through GET and PUT and keeps the latest profile", async () => {
  const { offers, button, form } = await setup();
  fireEvent.submit(form);
  expect(api).not.toHaveBeenCalled();
  fireEvent.click(offers);
  const get = deferredPreferences();
  const put = deferredPreferences();
  api.mockReturnValueOnce(get.promise).mockReturnValueOnce(put.promise);
  for (let i = 0; i < 10; i++) fireEvent.submit(form);
  expect(api).toHaveBeenCalledTimes(1);
  expect(button).toBeDisabled();
  expect(button).toHaveTextContent("Đang lưu");
  expect(screen.getByText("Đặt về mặc định").closest("button")).toBeDisabled();
  for (const control of screen.getAllByRole("switch"))
    expect(control).toBeDisabled();
  const fresh = { ...initial, province: "Đà Nẵng" };
  get.resolve(fresh);
  await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
  fireEvent.submit(form);
  expect(api).toHaveBeenCalledTimes(2);
  expect(api).toHaveBeenLastCalledWith(
    "/api/v1/users/me/preferences",
    expect.anything(),
    { method: "PUT", body: { ...fresh, offers: false } },
  );
  put.resolve({ ...fresh, offers: false });
  await waitFor(() => expect(offers).toBeEnabled());
  expect(button).toBeDisabled();
  fireEvent.click(offers);
  expect(button).toBeEnabled();
});

it.each(["GET", "PUT"])(
  "unlocks after failed %s and retries the draft",
  async (method) => {
    const { offers, button } = await setup();
    if (method === "PUT") api.mockResolvedValueOnce(initial);
    api.mockRejectedValueOnce(new Error("offline"));
    fireEvent.click(offers);
    fireEvent.click(button);
    await waitFor(() => expect(button).toBeEnabled());
    expect(offers).not.toBeChecked();
    api.mockClear();
    fireEvent.click(button);
    await waitFor(() => expect(offers).toBeEnabled());
    expect(api).toHaveBeenCalledTimes(2);
    expect(button).toBeDisabled();
  },
);
