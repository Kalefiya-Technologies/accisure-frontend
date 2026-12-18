"use client";

import { useEffect, useSyncExternalStore } from "react";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import { loadBackendTokens } from "@/app/lib/backend-session";
import {
  EMPTY_PLATFORM_WORKSPACES,
  platformWorkspacesEqual,
  readPlatformWorkspaces,
  replacePlatformWorkspaces,
  subscribePlatformWorkspaces,
  type PlatformCompanyWorkspace,
} from "@/app/lib/platform-workspace";
import { nestListCompanies } from "@/app/lib/tenants-api";

export function usePlatformWorkspaces(): PlatformCompanyWorkspace[] {
  const workspaces = useSyncExternalStore(
    subscribePlatformWorkspaces,
    readPlatformWorkspaces,
    () => EMPTY_PLATFORM_WORKSPACES
  );

  useEffect(() => {
    if (!isBackendAuthConfigured() || loadBackendTokens()?.portal !== "PLATFORM") {
      return;
    }
    void nestListCompanies()
      .then((rows) => {
        if (platformWorkspacesEqual(readPlatformWorkspaces(), rows)) return;
        replacePlatformWorkspaces(rows);
      })
      .catch(() => undefined);
  }, []);

  return workspaces;
}
