"use client";

import { useSyncExternalStore } from "react";
import { BACKEND_SESSION_EVENT } from "@/app/lib/backend-session";
import { isCompanyApiSession } from "@/app/lib/nest-fetch";

function subscribe(onChange: () => void) {
  window.addEventListener(BACKEND_SESSION_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(BACKEND_SESSION_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useCompanyApiSession(): boolean {
  return useSyncExternalStore(subscribe, isCompanyApiSession, () => false);
}
