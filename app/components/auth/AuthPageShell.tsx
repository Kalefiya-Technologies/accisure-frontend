import React, { type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/app/components/layout/BrandLogo";
import { focusRing, panel } from "@/app/components/ui/styles";

export interface AuthPageShellProps {
  children: ReactNode;
  maxWidth?: "sm" | "md";
}

/** Shared, centered layout for authentication and access states. */
export function AuthPageShell({ children, maxWidth = "md" }: AuthPageShellProps) {
  const footerLink = `rounded-sm underline-offset-4 hover:underline ${focusRing}`;

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <BrandLogo href="/" />
          <Link
            href="/"
            aria-label="Back to website"
            title="Back to website"
            className={`inline-flex size-10 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 ${focusRing}`}
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
        <div className={`w-full min-w-0 p-5 shadow-sm sm:p-8 ${maxWidth === "sm" ? "max-w-md" : "max-w-xl"} ${panel}`}>
          {children}
        </div>
      </main>

      <footer className="flex flex-wrap justify-center gap-x-4 gap-y-2 px-4 pb-6 text-xs text-slate-600">
        <Link href="/privacy-policy" className={footerLink}>Privacy policy</Link>
        <Link href="/terms" className={footerLink}>Terms &amp; conditions</Link>
      </footer>
    </div>
  );
}
