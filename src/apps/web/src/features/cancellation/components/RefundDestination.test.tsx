import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "@/mocks/server";
import { afterEach, expect, it } from "vitest";
import { RefundDestination } from "@/shared/ui/RefundDestination";

afterEach(cleanup);
it("submits the selected bank and leading zeros, then masks the account", async () => {
  const user = userEvent.setup();
  let sent: unknown;
  server.use(
    http.get("*/api/v1/refunds/banks", () =>
      HttpResponse.json({ "970415": "VietinBank" }),
    ),
    http.get("*/api/v1/refunds/:id/destination", () =>
      HttpResponse.json({
        approved: false,
        version: sent ? crypto.randomUUID() : null,
        destination: sent
          ? {
              bankBin: "970415",
              bankName: "VietinBank",
              accountNumber: "•••• 6789",
              accountHolder: "LAN",
            }
          : null,
      }),
    ),
    http.put("*/api/v1/refunds/:id/destination", async ({ request }) => {
      sent = await request.json();
      return HttpResponse.json({ saved: true });
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RefundDestination id="test" />
    </QueryClientProvider>,
  );
  const add = await screen.findByText("Bổ sung tài khoản nhận tiền");
  expect(screen.queryByRole("combobox")).toBeNull();
  await user.click(add);
  await screen.findByRole("option", { name: "VietinBank" });
  await user.selectOptions(screen.getByRole("combobox"), "970415");
  await user.type(screen.getByLabelText("Số tài khoản"), "00123456789");
  await user.type(screen.getByLabelText("Tên chủ tài khoản"), "LAN");
  await user.click(screen.getByText("Lưu thông tin nhận tiền"));
  expect(await screen.findByText(/•••• 6789/)).toBeVisible();
  expect(sent).toEqual({
    bankBin: "970415",
    accountNumber: "00123456789",
    accountHolder: "LAN",
    version: null,
  });
  expect(screen.queryByDisplayValue("00123456789")).toBeNull();
});
