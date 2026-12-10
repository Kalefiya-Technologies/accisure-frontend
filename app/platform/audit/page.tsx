"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function PlatformAuditRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/platform/compliance");
  }, [router]);
  return null;
}
