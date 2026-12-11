"use client";

import { useSyncExternalStore } from "react";
import {
  readPlatformWorkspaces,
  subscribePlatformWorkspaces,
  type PlatformCompanyWorkspace,
} from "@/app/lib/platform-workspace";

const EMPTY: PlatformCompanyWorkspace[] = [];

export function usePlatformWorkspaces(): PlatformCompanyWorkspace[] {
  return useSyncExternalStore(
    subscribePlatformWorkspaces,
    readPlatformWorkspaces,
    () => EMPTY
  );
}
