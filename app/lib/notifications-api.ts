import { fetchAuthorizedDashboard } from "@/app/lib/api-client";
import type { DashboardNotification } from "@/app/lib/dashboard-types";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import { loadBackendTokens } from "@/app/lib/backend-session";
import { nestFetch } from "@/app/lib/nest-fetch";

/**
 * Nest in-app notifications for a signed-in portal.
 * Platform: GET /api/v1/notifications.
 * Company: dashboard activity cards on GET /api/v1/dashboard (no separate company inbox API).
 * Returns null when there is no Nest session so callers can use the demo BFF.
 */
export async function fetchNestNotifications(): Promise<
  DashboardNotification[] | null
> {
  if (!isBackendAuthConfigured()) return null;
  const session = loadBackendTokens();
  if (!session) return null;

  if (session.portal === "PLATFORM") {
    const payload = await nestFetch<{ notifications?: DashboardNotification[] }>(
      "/api/v1/notifications"
    );
    return Array.isArray(payload.notifications) ? payload.notifications : [];
  }

  if (session.portal === "COMPANY") {
    const payload = await fetchAuthorizedDashboard({
      userId: "",
      fullName: "",
      roles: [],
      permissions: [],
    });
    return Array.isArray(payload.notifications) ? payload.notifications : [];
  }

  return null;
}
