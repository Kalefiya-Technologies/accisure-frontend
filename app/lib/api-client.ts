import type { DashboardConfigResponse } from "./dashboard-types";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(
  /\/$/,
  ""
);

export interface DashboardFetchParams {
  userId: string;
  fullName: string;
  roles: string[];
  permissions: string[];
  from?: string;
  to?: string;
  timezone?: string;
}

/**
 * Fetches the user's authorized dashboard configuration, widgets, and navigation groups
 * from the configured backend (`NEXT_PUBLIC_API_BASE_URL`) or Next.js `/api/dashboard`.
 */
export async function fetchAuthorizedDashboard(
  params: DashboardFetchParams,
  signal?: AbortSignal
): Promise<DashboardConfigResponse> {
  const search = new URLSearchParams();
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.timezone) search.set("timezone", params.timezone);

  const query = search.toString();
  const endpoint = `${API_BASE_URL}/api/dashboard${query ? `?${query}` : ""}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-User-Id": params.userId,
    },
    body: JSON.stringify({
      userId: params.userId,
      fullName: params.fullName,
      roles: params.roles,
      permissions: params.permissions,
      from: params.from ?? "",
      to: params.to ?? "",
      timezone: params.timezone ?? "UTC",
    }),
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    const errBody = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(
      errBody.error ?? `Dashboard request failed (${response.status})`
    );
  }

  return (await response.json()) as DashboardConfigResponse;
}
