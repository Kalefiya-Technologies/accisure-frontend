import React from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { focusRing } from "@/app/components/ui/styles";

export function BrandLogo({
  href = "/",
  variant = "dark",
  compact = false,
  onNavigate,
}: {
  href?: string;
  variant?: "dark" | "light";
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const textColor = variant === "light" ? "text-card" : "text-navy";
  const markTone =
    variant === "light"
      ? "bg-card/12 text-card ring-1 ring-card/25"
      : "bg-navy text-card";

  return (
    <Link href={href} onNavigate={onNavigate} aria-label="AcciSure Motor Assurance"
      className={`group inline-flex items-center gap-3 rounded-sm ${focusRing}`}>
      <span
        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition group-hover:opacity-90 ${markTone}`}
      >
        <ShieldCheck className="h-5 w-5" />
      </span>
      {!compact && (
        <div className="leading-none">
          <span className={`font-display text-2xl tracking-tight ${textColor}`}>
            Acci<span className="text-primary">Sure</span>
          </span>
          <span
            className={`mt-1 block text-[10px] font-semibold uppercase tracking-[0.18em] ${
              variant === "light" ? "text-card/55" : "text-navy/50"
            }`}
          >
            Motor Assurance
          </span>
        </div>
      )}
    </Link>
  );
}
