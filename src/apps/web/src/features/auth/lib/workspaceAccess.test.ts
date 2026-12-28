import { describe, expect, it } from "vitest";
import {
  canOpenOperator,
  workspaceAccess,
  workspaceRedirect,
} from "./workspaceAccess";
import { backendSessionSchema, type StoredSession } from "@/shared/api/session";

function session(
  roles: string[] = [],
  status = "ACTIVE",
  memberRoles = ["OPERATOR_ADMIN"],
): StoredSession {
  return {
    ...backendSessionSchema.parse({
      accessToken: `head.${btoa(JSON.stringify({ org: "test", org_role: status === "ACTIVE" ? memberRoles : [] }))}.signature`,
      refreshToken: "test",
      tokenType: "Bearer",
      expiresIn: 3600,
      sessionId: "019aff01-0000-7000-8000-000000091001",
      user: {
        id: "da7a2026-6285-88d8-f9df-bac580a7e10f",
        roles,
        organizationMemberships: [{ status, roleCodes: memberRoles }],
      },
    }),
    expiresAt: Date.now() + 3600000,
  };
}
describe("workspace navigation", () => {
  it("reads organization membership roles even when global roles are empty", () => {
    expect(workspaceAccess(session()).home).toBe("/operator/trips");
  });
  it.each([
    ["OPERATOR_FINANCE", "reports", "reports settlements refund-requests"],
    ["OPERATOR_OPERATIONS", "trips", "trips bookings refund-requests"],
    ["OPERATOR_SCHEDULER", "trips", "trips trips/new vehicles routes drivers"],
    [
      "OPERATOR_ADMIN",
      "trips",
      "trips trips/new bookings vehicles routes drivers organization reports settlements refund-requests",
    ],
    ["DRIVER", "my-trips", "my-trips"],
  ])("limits navigation to the active JWT role %s", (role, home, allowed) => {
    const claims = btoa(JSON.stringify({ org: "test", org_role: role }));
    const current = { ...session(), accessToken: `head.${claims}.signature` };
    expect(workspaceAccess(current).home).toBe("/operator/" + home);
    for (const path of "trips trips/new bookings vehicles routes drivers organization reports settlements refund-requests my-trips".split(
      " ",
    )) {
      const url = "/operator/" + path;
      const permitted = allowed.split(" ").includes(path);
      expect(canOpenOperator(url, current)).toBe(permitted);
      expect(workspaceRedirect(url, current)).toBe(
        permitted ? url : "/operator/" + home,
      );
    }
  });
  it("ignores inactive memberships", () => {
    expect(workspaceAccess(session([], "INACTIVE")).operator).toBe(false);
  });
  it("takes driver-only accounts to their assigned trips even from a management link", () => {
    const claims = btoa(
      JSON.stringify({ org: "test-organization", org_role: "DRIVER" }),
    );
    const driver = {
      ...session([], "ACTIVE", ["DRIVER"]),
      accessToken: `head.${claims}.signature`,
    };
    expect(workspaceAccess(driver).home).toBe("/operator/my-trips");
    expect(workspaceRedirect("/operator/drivers", driver)).toBe(
      "/operator/my-trips",
    );
  });
  it("takes platform admins to system administration", () => {
    expect(workspaceRedirect(undefined, session(["PLATFORM_ADMIN"]))).toBe(
      "/admin/organizations",
    );
  });
  it("returns an operator to a protected deep link after login", () => {
    expect(
      workspaceRedirect("/operator/vehicles?edit=vehicle-1", session()),
    ).toBe("/operator/vehicles?edit=vehicle-1");
  });
  it("does not send customers into a management workspace", () => {
    expect(
      workspaceRedirect("/operator/trips", session([], "ACTIVE", [])),
    ).toBe("/account/tickets");
  });
  it("keeps the trip and passenger count when returning to a direct seat link", () => {
    const path =
      "/trips/019b3000-0000-7000-8000-000000007001/seats?passengerCount=2";
    expect(workspaceRedirect(path, session([], "ACTIVE", []))).toBe(path);
  });
  it.each([
    "https://evil.test",
    "//evil.test",
    "/\\evil.test",
    "/operator/%2e%2e/%2f%2fevil.test",
  ])("rejects an unsafe redirect %s", (input) => {
    expect(workspaceRedirect(input, session())).toBe("/operator/trips");
  });
});
