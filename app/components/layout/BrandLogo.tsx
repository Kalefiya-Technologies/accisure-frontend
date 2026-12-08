import React from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { focusRing } from "@/app/components/ui/styles";

export function BrandLogo({
  href = "/",
  variant = "dark",
  onNavigate,
}: {
  href?: string;
  variant?: "dark" | "light";
  onNavigate?: () => void;
}) {
  const markTone =
    variant === "light"
      ? "bg-navy text-white ring-1 ring-gold/70"
      : "bg-navy text-white ring-1 ring-border";

  return (
    <Link
      href={href}
      onNavigate={onNavigate}
      aria-label="AcciSure Motor Assurance"
      title="AcciSure"
      className={`group inline-flex items-center rounded-sm ${focusRing}`}
    >
      <span
        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md transition group-hover:opacity-90 ${markTone}`}
      >
        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
      </span>
    </Link>
  );
}
