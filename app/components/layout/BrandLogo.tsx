import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function BrandLogo({
  href = "/",
  variant = "dark",
  compact = false,
}: {
  href?: string;
  variant?: "dark" | "light";
  compact?: boolean;
}) {
  const textColor = variant === "light" ? "text-card" : "text-navy";
  const accentColor = variant === "light" ? "text-primary" : "text-primary";

  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group">
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-card shadow-xs transition group-hover:bg-primary/90">
        <ShieldCheck className="h-5 w-5" />
      </span>
      {!compact && (
        <div className="leading-none">
          <span className={`text-xl font-bold tracking-tight ${textColor}`}>
            Acci<span className={accentColor}>Sure</span>
          </span>
          <span
            className={`mt-0.5 block text-[10px] font-medium tracking-wide uppercase ${
              variant === "light" ? "text-card/60" : "text-navy/55"
            }`}
          >
            Motor Assurance
          </span>
        </div>
      )}
    </Link>
  );
}
