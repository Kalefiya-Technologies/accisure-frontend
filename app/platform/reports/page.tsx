"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function PlatformReportsRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/platform/analytics");
  }, [router]);
  return null;
}
