import React from "react";
import Link from "next/link";
import { PlatformNetworkMark } from "@/app/components/auth/PlatformNetworkMark";
import { focusRing } from "@/app/components/ui/styles";

export function BrandLogo({
  href = "/",
  variant = "dark",
  onNavigate,
  showWordmark = true,
}: {
  href?: string;
  variant?: "dark" | "light";
  onNavigate?: () => void;
  showWordmark?: boolean;
}) {
  const markTone =
    variant === "light"
      ? "bg-navy text-white ring-1 ring-gold/70"
      : "bg-navy text-white ring-1 ring-border";
  const wordmarkTone =
    variant === "light" ? "text-card" : "text-navy";

  return (
    <Link
      href={href}
      onNavigate={onNavigate}
      aria-label="AcciSure platform"
      title="AcciSure"
      className={`group inline-flex items-center gap-2.5 rounded-sm ${focusRing}`}
    >
      <span
        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md transition group-hover:opacity-90 ${markTone}`}
      >
        <PlatformNetworkMark className="h-5 w-5" />
      </span>
      {showWordmark ? (
        <span
          className={`font-display text-xl leading-none tracking-tight transition group-hover:opacity-90 ${wordmarkTone}`}
        >
          AcciSure
        </span>
      ) : null}
    </Link>
  );
}
