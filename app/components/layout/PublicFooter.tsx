import Link from "next/link";
import { Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { BrandLogo } from "./BrandLogo";

export function PublicFooter() {
  return (
    <footer className="bg-navy text-card">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand Summary */}
          <div className="space-y-4 lg:col-span-4">
            <BrandLogo href="/" variant="light" />
            <p className="max-w-sm text-sm leading-relaxed text-card/70">
              Motor accident assurance engineered for speed, transparency, and
              trust. Connecting vehicle owners, claims specialists, and
              certified repair partners on one unified platform.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-success/35 bg-success/15 px-3 py-1 text-xs font-semibold text-success">
              <span className="h-2 w-2 rounded-full bg-success" />
              24/7 Claims &amp; Roadside Triage Active
            </div>
          </div>

          {/* Platform */}
          <div className="space-y-3 lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-card/55">
              Platform
            </h3>
            <ul className="space-y-2.5 text-sm text-card/80">
              <li>
                <Link href="/services" className="transition hover:text-primary">
                  Insurance Services
                </Link>
              </li>
              <li>
                <Link
                  href="/how-it-works"
                  className="transition hover:text-primary"
                >
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/about" className="transition hover:text-primary">
                  About AcciSure
                </Link>
              </li>
              <li>
                <Link href="/contact" className="transition hover:text-primary">
                  Contact Us
                </Link>
              </li>
            </ul>
          </div>

          {/* Account */}
          <div className="space-y-3 lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-card/55">
              Account Access
            </h3>
            <ul className="space-y-2.5 text-sm text-card/80">
              <li>
                <Link href="/login" className="transition hover:text-primary">
                  Sign In to Portal
                </Link>
              </li>
              <li>
                <Link href="/register" className="transition hover:text-primary">
                  Create Customer Account
                </Link>
              </li>
              <li>
                <Link
                  href="/forgot-password"
                  className="transition hover:text-primary"
                >
                  Password Recovery
                </Link>
              </li>
              <li>
                <Link
                  href="/verify-email"
                  className="transition hover:text-primary"
                >
                  Email Verification
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Legal */}
          <div className="space-y-3 lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-card/55">
              Support &amp; Trust
            </h3>
            <ul className="space-y-2.5 text-sm text-card/80">
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-primary" />
                <span>+1 (800) 555-0194</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-primary" />
                <span>claims@accisure.com</span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>400 Harbor View Plaza, Suite 900</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-card/12 pt-6 text-xs text-card/65 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span>
              &copy; 2026 AcciSure Motor Assurance Technologies Inc. All rights
              reserved.
            </span>
          </div>
          <div className="flex items-center gap-5">
            <Link
              href="/privacy-policy"
              className="transition hover:text-card"
            >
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
