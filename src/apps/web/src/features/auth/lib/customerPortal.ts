import { isMockApi } from "@/shared/api/config";
import { workspaceAccess } from "./workspaceAccess";

// Staff sessions are origin-specific. Never send credentials or return paths across portals.
export function staffLoginHref(): string | null {
  return isMockApi ? null : externalPortalHref(workspaceAccess().home);
}

export function externalPortalHref(path: string): string | null {
  if (isMockApi || typeof window === "undefined") return null;
  const isOperator = path.startsWith("/operator/");
  const isAdmin = path.startsWith("/admin/");
  if (!isOperator && !isAdmin) return null;
  const envOrigin = isOperator
    ? import.meta.env.VITE_OPERATOR_WEB_ORIGIN
    : import.meta.env.VITE_ADMIN_WEB_ORIGIN;
  if (typeof envOrigin === "string" && envOrigin.trim()) {
    return `${envOrigin.trim().replace(/\/+$/, "")}/login`;
  }
  const { protocol, hostname } = window.location;
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    return `${protocol}//${hostname}:${isOperator ? 5174 : 5175}/login`;
  }
  const rootHost = hostname.replace(/^www\./, "");
  return `${protocol}//${isOperator ? "operator" : "admin"}.${rootHost}/login`;
}
