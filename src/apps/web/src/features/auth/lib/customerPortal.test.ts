import { afterEach, describe, expect, it, vi } from "vitest";
import { externalPortalHref, staffLoginHref } from "./customerPortal";
import { readApiSession } from "@/shared/api/session";

vi.mock("@/shared/api/config", () => ({ isMockApi: false }));
vi.mock("@/shared/api/session", () => ({ readApiSession: vi.fn() }));

describe("customer portal staff sign-in", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it.each([
    ["PLATFORM_ADMIN", "http://localhost:5175/login"],
    ["OPERATOR_ADMIN", "http://localhost:5174/login"],
    ["DRIVER", "http://localhost:5174/login"],
    ["CUSTOMER", null],
  ])("routes %s to the correct origin", (role, expected) => {
    vi.stubGlobal("window", { location: new URL("http://localhost:5173") });
    vi.mocked(readApiSession).mockReturnValue({
      accessToken: "test",
      refreshToken: "test-refresh",
      tokenType: "Bearer",
      expiresIn: 3600,
      expiresAt: Date.now() + 3600000,
      sessionId: "019aff01-0000-7000-8000-000000091001",
      user: { id: "da7a2026-6285-88d8-f9df-bac580a7e10f", roles: [role] },
    });
    expect(staffLoginHref()).toBe(expected);
  });

  it("uses the staff subdomain without forwarding query parameters", () => {
    vi.stubGlobal("window", {
      location: new URL("https://www.blueistrue.online"),
    });
    expect(externalPortalHref("/admin/organizations?from=account")).toBe(
      "https://admin.blueistrue.online/login",
    );
  });

  it("respects the configured operator origin", () => {
    vi.stubEnv("VITE_OPERATOR_WEB_ORIGIN", "https://ops.example.test/");
    expect(externalPortalHref("/operator/trips")).toBe(
      "https://ops.example.test/login",
    );
  });
});
