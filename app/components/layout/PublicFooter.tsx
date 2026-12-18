import Link from "next/link";
import { BrandLogo } from "./BrandLogo";

export function PublicFooter() {
  return (
    <footer className="bg-navy text-card">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-5">
            <BrandLogo href="/" variant="light" />
            <p className="max-w-md text-sm leading-relaxed text-card/65">
              AcciSure is the platform. Insurance companies are its customers,
              and each company runs its own insurance business in a separate
              workspace.
            </p>
          </div>

          <div className="space-y-3 lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-card/45">
              Platform
            </h3>
            <ul className="space-y-2.5 text-sm text-card/75">
              <li>
                <Link href="/services" className="transition hover:text-card">
                  Services
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="transition hover:text-card">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/about" className="transition hover:text-card">
                  About
                </Link>
              </li>
              <li>
                <Link href="/contact" className="transition hover:text-card">
                  Contact
                </Link>
              </li>
              <li>
                <Link href="/guest-report" className="transition hover:text-card">
                  Report an accident
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-card/45">
              Account
            </h3>
            <ul className="space-y-2.5 text-sm text-card/75">
              <li>
                <Link href="/login" className="transition hover:text-card">
                  Insurance company sign in
                </Link>
              </li>
              <li>
                <Link href="/register/insurer" className="transition hover:text-card">
                  Register an insurance company
                </Link>
              </li>
              <li>
                <Link href="/forgot-password" className="transition hover:text-card">
                  Password Recovery
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-card/45">
              Support
            </h3>
            <ul className="space-y-2.5 text-sm text-card/75">
              <li>
                <a
                  href="mailto:platform@accisure.com"
                  className="transition hover:text-card"
                >
                  platform@accisure.com
                </a>
              </li>
              <li>
                <Link href="/contact" className="transition hover:text-card">
                  Contact form
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-card/10 pt-6 text-xs text-card/50 sm:flex-row sm:items-center">
          <span>
            &copy; 2026 AcciSure platform
          </span>
          <div className="flex items-center gap-5">
            <Link href="/privacy-policy" className="transition hover:text-card">
              Privacy Policy
            </Link>
            <Link href="/terms" className="transition hover:text-card">
              Terms &amp; Conditions
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
