import Link from "next/link";
import { FileText, ShieldCheck } from "lucide-react";
import { PublicLayout } from "@/app/components/layout/PublicLayout";

const TERMS_SECTIONS = [
  {
    id: "acceptance",
    title: "1. Acceptance of Terms",
    body: "By registering an AcciSure customer account or accessing the AcciSure portal, you agree to comply with these Terms & Conditions and all applicable motor insurance regulations.",
  },
  {
    id: "eligibility",
    title: "2. Account Registration & Role Governance",
    body: "Public self-registration is reserved exclusively for Vehicle Owners. Every account requires a unique email address and verified email confirmation prior to portal activation. Insurance Staff and Garage Manager accounts are provisioned solely by authorized System Administrators.",
  },
  {
    id: "accuracy",
    title: "3. Claim Accuracy & Documentation",
    body: "Policyholders must submit truthful incident reports, authentic photographs, and accurate repair invoices. Submitting falsified evidence may result in claim denial, policy cancellation, or account suspension.",
  },
  {
    id: "suspension",
    title: "4. Account Activation & Suspension",
    body: "AcciSure reserves the right to suspend accounts exhibiting suspicious activity, policy breaches, or security risks. Suspended accounts are immediately blocked from signing in or accessing protected portal routes.",
  },
  {
    id: "repairs",
    title: "5. Certified Garage Services & Payouts",
    body: "AI triage scores provide preliminary guidance and do not replace final adjuster verification where manual review is required. Direct payouts and partner garage repairs remain subject to active policy coverage limits and deductibles.",
  },
] as const;

export default function TermsPage() {
  return (
    <PublicLayout>
      <section className="border-b border-navy/10 bg-card">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <FileText className="h-3.5 w-3.5" />
              Legal &amp; Terms
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-navy sm:text-4xl">
              Terms &amp; Conditions
            </h1>
            <p className="text-xs font-medium text-navy/60">
              Effective Date: December 1, 2026 &middot; Document ID: ACC-LEG-TERM-02
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-2xl border border-navy/10 bg-card p-5 shadow-2xs">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-navy/60">
                Clauses
              </h2>
              <ul className="mt-3 space-y-2 text-xs font-medium">
                {TERMS_SECTIONS.map((s) => (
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
                Also see our{" "}
                <Link
                  href="/privacy-policy"
                  className="font-semibold text-primary hover:underline"
                >
                  Privacy Policy
                </Link>
              </div>
            </div>
          </aside>

          <div className="space-y-6 lg:col-span-8">
            <div className="rounded-2xl border border-navy/10 bg-card p-6 shadow-2xs sm:p-8">
              <div className="mb-6 flex items-center gap-2.5 rounded-xl bg-page p-4 text-xs text-navy/80">
                <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
                <span>
                  Please read these terms carefully before registering a Vehicle
                  Owner account or submitting an insurance claim on AcciSure.
                </span>
              </div>

              <div className="space-y-8">
                {TERMS_SECTIONS.map((s) => (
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
