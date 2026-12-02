import Link from "next/link";
import { Lock, ShieldCheck } from "lucide-react";
import { PublicLayout } from "@/app/components/layout/PublicLayout";

const SECTIONS = [
  {
    id: "collection",
    title: "1. Information We Collect",
    body: "AcciSure collects account registration details (name, email address, phone number), vehicle policy identifiers, accident reports, damage photographs, and repair estimates strictly necessary to administer motor insurance coverage and process claims.",
  },
  {
    id: "usage",
    title: "2. How We Use Your Data",
    body: "Submitted data is used to authenticate users, verify policy eligibility, perform AI-assisted damage triage, coordinate certified garage repairs, prevent fraudulent claims, and deliver real-time status notifications.",
  },
  {
    id: "role-access",
    title: "3. Role-Based Access & Security Controls",
    body: "AcciSure enforces strict role-based permissions across Vehicle Owners, Insurance Staff, Garage Managers, and System Administrators. Authorized repair partners only access claim repair details assigned to their workshop.",
  },
  {
    id: "retention",
    title: "4. Retention & Audit Logging",
    body: "Policy and claims records are retained in accordance with applicable motor insurance regulatory standards. Security logs record authentication, verification, and administrative status updates to safeguard account integrity.",
  },
  {
    id: "rights",
    title: "5. Your Privacy Rights",
    body: "You may review your profile details, update your password, request corrections to inaccurate personal data, or contact our privacy compliance team regarding data export or deletion requests.",
  },
] as const;

export default function PrivacyPolicyPage() {
  return (
    <PublicLayout>
      <section className="border-b border-navy/10 bg-card">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Lock className="h-3.5 w-3.5" />
              Legal &amp; Compliance
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-navy sm:text-4xl">
              Privacy Policy
            </h1>
            <p className="text-xs font-medium text-navy/60">
              Effective Date: December 1, 2026 &middot; Document ID: ACC-LEG-PRIV-02
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-2xl border border-navy/10 bg-card p-5 shadow-2xs">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-navy/60">
                Contents
              </h2>
              <ul className="mt-3 space-y-2 text-xs font-medium">
                {SECTIONS.map((s) => (
                  <li key={s.id}>
                    <a
                      href={`#${s.id}`}
                      className="block rounded-lg px-2.5 py-1.5 text-navy/75 transition hover:bg-page hover:text-primary"
                    >
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
              <div className="mt-5 border-t border-navy/10 pt-4 text-xs text-navy/65">
                Questions?{" "}
                <Link
                  href="/contact"
                  className="font-semibold text-primary hover:underline"
                >
                  Contact Privacy Desk
                </Link>
              </div>
            </div>
          </aside>

          <div className="space-y-6 lg:col-span-8">
            <div className="rounded-2xl border border-navy/10 bg-card p-6 shadow-2xs sm:p-8">
              <div className="mb-6 flex items-center gap-2.5 rounded-xl bg-page p-4 text-xs text-navy/80">
                <ShieldCheck className="h-4 w-4 shrink-0 text-success" />
                <span>
                  AcciSure Motor Assurance Technologies Inc. is committed to
                  protecting policyholder privacy and maintaining transparent
                  data governance.
                </span>
              </div>

              <div className="space-y-8">
                {SECTIONS.map((s) => (
                  <section key={s.id} id={s.id} className="scroll-mt-24 space-y-2">
                    <h2 className="text-lg font-bold text-navy">{s.title}</h2>
                    <p className="text-sm leading-relaxed text-navy/75">
                      {s.body}
                    </p>
                  </section>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
