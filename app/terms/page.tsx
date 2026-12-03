import Link from "next/link";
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
      <section className="mx-auto max-w-5xl px-4 pb-10 pt-16 sm:px-6 lg:px-8 lg:pt-20">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
          Legal
        </p>
        <h1 className="mt-4 font-display text-4xl tracking-tight text-navy sm:text-5xl">
          Terms &amp; Conditions
        </h1>
        <p className="mt-4 font-mono text-xs text-navy/60">
          Effective December 1, 2026 &middot; Document ACC-LEG-TERM-02
        </p>
        <p className="mt-6 max-w-2xl text-base leading-relaxed text-navy/75">
          Please read these terms carefully before registering a Vehicle Owner account or submitting an insurance claim on AcciSure.
        </p>
      </section>

      <section className="mx-auto max-w-5xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="grid gap-12 border-t border-navy/10 pt-10 lg:grid-cols-12">
          <aside className="lg:col-span-4">
            <nav aria-label="Clauses" className="lg:sticky lg:top-24">
              <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                Clauses
              </h2>
              <ul className="mt-4 space-y-2 border-l border-navy/10 text-sm">
                {TERMS_SECTIONS.map((s) => (
                  <li key={s.id}>
                    <a
                      href={`#${s.id}`}
                      className="-ml-px block border-l border-transparent pl-4 text-navy/70 transition hover:border-primary hover:text-primary"
                    >
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-sm text-navy/65">
                Also see our 
                <Link
                  href="/privacy-policy"
                  className="font-semibold text-primary hover:underline"
                >
                  Privacy Policy
                </Link>
              </p>
            </nav>
          </aside>

          <div className="space-y-10 lg:col-span-8">
            {TERMS_SECTIONS.map((s) => (
              <section key={s.id} id={s.id} className="scroll-mt-24">
                <h2 className="font-display text-2xl tracking-tight text-navy sm:text-3xl">
                  {s.title}
                </h2>
                <p className="mt-3 text-base leading-relaxed text-navy/75">
                  {s.body}
                </p>
              </section>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}