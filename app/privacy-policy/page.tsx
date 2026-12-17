import Link from "next/link";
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
    body: "AcciSure enforces strict role-based permissions across Vehicle Owners, Insurance Officers, Garage Managers, and Platform Administrators. Platform Administrators manage the platform and do not receive insurer claims, customer records, or settlement payments. Authorized repair partners only access claim repair details assigned to their workshop.",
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
      <section className="mx-auto max-w-5xl px-4 pb-10 pt-16 sm:px-6 lg:px-8 lg:pt-20">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
          Legal
        </p>
        <h1 className="mt-4 font-display text-4xl tracking-tight text-navy sm:text-5xl">
          Privacy Policy
        </h1>
        <p className="mt-4 font-mono text-xs text-navy/60">
          Effective December 1, 2026 &middot; Document ACC-LEG-PRIV-02
        </p>
        <p className="mt-6 max-w-2xl text-base leading-relaxed text-navy/75">
          AcciSure is a platform for independent insurers. It is committed to protecting privacy and maintaining transparent data governance.
        </p>
      </section>

      <section className="mx-auto max-w-5xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="grid gap-12 border-t border-navy/10 pt-10 lg:grid-cols-12">
          <aside className="lg:col-span-4">
            <nav aria-label="Contents" className="lg:sticky lg:top-24">
              <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                Contents
              </h2>
              <ul className="mt-4 space-y-2 border-l border-navy/10 text-sm">
                {SECTIONS.map((s) => (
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
                Questions? 
                <Link
                  href="/contact"
                  className="font-semibold text-primary hover:underline"
                >
                  Contact Privacy Desk
                </Link>
              </p>
            </nav>
          </aside>

          <div className="space-y-10 lg:col-span-8">
            {SECTIONS.map((s) => (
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