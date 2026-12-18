import type { DashboardConfigResponse } from "./dashboard-types";
import { isCompanyApiSession, nestFetch } from "./nest-fetch";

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

const companyDashboardInflight = new Map<
  string,
  Promise<DashboardConfigResponse>
>();

function companyDashboardPath(params: DashboardFetchParams): string {
  const search = new URLSearchParams();
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.timezone) search.set("timezone", params.timezone);
  const query = search.toString();
  return `/api/v1/dashboard${query ? `?${query}` : ""}`;
}

function withCallerAbort<T>(
  promise: Promise<T>,
  signal?: AbortSignal
): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(new DOMException("Aborted", "AbortError"));
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      }
    );
  });
}

/**
 * Company Nest sessions load GET /api/v1/dashboard (JWT). Demo / no-session
 * still posts to Next `/api/dashboard` or `{API_BASE}/api/dashboard`.
 *
 * Overlapping company loads (shell nav, dashboard KPIs, company inbox) share
 * one in-flight GET for the same query. Aborting one caller does not cancel
 * the shared request.
 */
export async function fetchAuthorizedDashboard(
  params: DashboardFetchParams,
  signal?: AbortSignal
): Promise<DashboardConfigResponse> {
  if (isCompanyApiSession()) {
    const path = companyDashboardPath(params);
    let pending = companyDashboardInflight.get(path);
    if (!pending) {
      pending = nestFetch<DashboardConfigResponse>(path).finally(() => {
        if (companyDashboardInflight.get(path) === pending) {
          companyDashboardInflight.delete(path);
        }
      });
      companyDashboardInflight.set(path, pending);
    }
    return withCallerAbort(pending, signal);
  }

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
