import React from "react";
import {
  Building2,
  ClipboardCheck,
  CreditCard,
  ShieldCheck,
  Users,
} from "lucide-react";
import { panel } from "@/app/components/ui/styles";

const PLATFORM_DUTIES = [
  {
    title: "Company onboarding",
    description: "Review insurer applications, licences and compliance documents.",
    icon: ClipboardCheck,
  },
  {
    title: "Company Workspaces",
    description: "Approve companies and activate separated insurer workspaces.",
    icon: Building2,
  },
  {
    title: "Platform governance",
    description: "Manage invitations and platform-level access controls.",
    icon: ShieldCheck,
  },
  {
    title: "Subscriptions & Compliance",
    description: "Manage billing status, approvals and platform compliance.",
    icon: CreditCard,
  },
] as const;

export function PlatformLoginHero() {
  return (
    <div className="space-y-6 animate-fade-up">
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan">
          Platform control
        </p>
        <h2 className="font-display text-3xl leading-tight tracking-tight text-navy sm:text-[2.35rem]">
          AcciSure Platform Login
        </h2>
        <p className="max-w-xl text-sm leading-relaxed text-navy/75">
          This entry is for Platform Administrators only. AcciSure manages
          insurance companies as platform customers. It does not open a company
          insurance workspace.
        </p>
      </div>

      <section className={`space-y-4 p-5 sm:p-6 ${panel}`}>
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-md bg-navy text-gold">
            <Users className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy/55">
              Separate from company login
            </p>
            <p className="text-sm font-semibold text-navy">
              Platform staff ≠ insurer staff
            </p>
          </div>
        </div>
        <ul className="space-y-2 text-sm text-navy/70">
          <li>Platform Login → oversee companies, applications and invitations</li>
          <li>Company Login → operate one insurer workspace</li>
        </ul>
      </section>

      <section className="grid gap-3">
        {PLATFORM_DUTIES.map(({ title, description, icon: Icon }) => (
          <article key={title} className={`flex gap-3 px-4 py-4 ${panel}`}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-mist text-navy">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-navy">{title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-navy/65">{description}</p>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
