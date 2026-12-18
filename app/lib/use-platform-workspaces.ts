"use client";

import { useEffect, useSyncExternalStore } from "react";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import { loadBackendTokens } from "@/app/lib/backend-session";
import {
  readPlatformWorkspaces,
  replacePlatformWorkspaces,
  subscribePlatformWorkspaces,
  type PlatformCompanyWorkspace,
} from "@/app/lib/platform-workspace";
import { nestListCompanies } from "@/app/lib/tenants-api";

const EMPTY: PlatformCompanyWorkspace[] = [];

export function usePlatformWorkspaces(): PlatformCompanyWorkspace[] {
  const workspaces = useSyncExternalStore(
    subscribePlatformWorkspaces,
    readPlatformWorkspaces,
    () => EMPTY
  );

  useEffect(() => {
    if (!isBackendAuthConfigured() || loadBackendTokens()?.portal !== "PLATFORM") {
      return;
    }
    void nestListCompanies()
      .then((rows) => {
        replacePlatformWorkspaces(rows);
      })
      .catch(() => undefined);
  }, []);

  return workspaces;
}
