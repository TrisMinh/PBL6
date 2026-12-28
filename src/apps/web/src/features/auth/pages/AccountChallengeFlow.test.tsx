import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useAuthAction } from "../hooks/useAuthAction";
import { MockAccountChallenge } from "./MockAccountChallenge";

vi.mock("@/shared/api/config", () => ({ isMockApi: false, apiBaseUrl: "" }));
vi.mock("../components/AuthShell", () => ({
  AuthShell: ({ children }: { children: React.ReactNode }) => children,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const email = "customer@example.test";
const password = "Example123";
function Start({ reset }: { reset: boolean }) {
  const action = useAuthAction();
  return (
    <button
      onClick={() =>
        action.submit(
          reset
            ? { kind: "forgot", input: { email } }
            : {
                kind: "register",
                input: {
                  email,
                  password,
                  confirmPassword: password,
                  phone: "0901234567",
                  fullName: "Lan Nguyen",
                },
              },
        )
      }
    >
      Start
    </button>
  );
}

it.each([
  [false, false],
  [true, false],
  [false, true],
  [true, true],
])(
  "keeps the latest email challenge in this tab (reset=%s, resend=%s)",
  async (reset, resend) => {
    const first = crypto.randomUUID(),
      second = crypto.randomUUID();
    const accepted = (operationId: string) =>
      Response.json({ operationId, status: "ACCEPTED" }, { status: 202 });
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(accepted(first));
    if (resend) fetch.mockResolvedValueOnce(accepted(second));
    fetch.mockResolvedValueOnce(Response.json({}));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <Routes>
            <Route path="/" element={<Start reset={reset} />} />
            <Route
              path={reset ? "/reset-password" : "/verify-email"}
              element={<MockAccountChallenge reset={reset} />}
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByText("Start"));
    const code = await screen.findByLabelText(/Mã xác minh/);
    if (resend) {
      fireEvent.change(code, { target: { value: "123456" } });
      fireEvent.click(screen.getByText("Gửi lại mã"));
      await waitFor(() => expect(code).toHaveValue(""));
    }
    fireEvent.change(code, { target: { value: "234567" } });
    if (reset)
      for (const input of screen.getAllByLabelText(/mật khẩu mới/i))
        fireEvent.change(input, { target: { value: password } });
    fireEvent.click(
      screen.getByText(reset ? "Lưu mật khẩu mới" : "Xác nhận email"),
    );
    await screen.findByText("Tiếp tục đăng nhập");
    expect(
      JSON.parse(String(fetch.mock.calls[resend ? 2 : 1]?.[1]?.body)),
    ).toEqual({
      challengeId: resend ? second : first,
      code: "234567",
      ...(reset ? { newPassword: password } : {}),
    });
  },
);
