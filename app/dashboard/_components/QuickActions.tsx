import type { ComponentType } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CarFront,
  CheckCheck,
  DollarSign,
  FilePlus2,
  Gavel,
  Scale,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import type { Permission } from "@/app/lib/auth-types";

export interface DashboardQuickAction {
  id: string;
  label: string;
  description: string;
  href: string;
  requiredPermission: Permission;
  icon: ComponentType<{ className?: string }>;
}

export const STAFF_CRM_QUICK_ACTIONS: DashboardQuickAction[] = [
  {
    id: "register-accident",
    label: "Register accident",
    description: "Create an accident record on behalf of a customer",
    href: "/accidents/new",
    requiredPermission: "accident:create",
    icon: FilePlus2,
  },
  {
    id: "customers",
    label: "Customers",
    description: "Browse and verify customer records",
    href: "/customers",
    requiredPermission: "customer:view",
    icon: Users,
  },
  {
    id: "vehicles",
    label: "Vehicles",
    description: "Review ownerships and vehicle records",
    href: "/vehicles",
    requiredPermission: "vehicle:view",
    icon: CarFront,
  },
  {
    id: "policies",
    label: "Policies",
    description: "Open effective and draft policies",
    href: "/policies",
    requiredPermission: "policy:view",
    icon: ShieldCheck,
  },
  {
    id: "premiums",
    label: "Premiums",
    description: "Track due and overdue invoices",
    href: "/premiums",
    requiredPermission: "premium:view",
    icon: DollarSign,
  },
  {
    id: "police",
    label: "Police investigations",
    description: "Open Traffic Police cases referred from accidents",
    href: "/police",
    requiredPermission: "police:view",
    icon: ShieldAlert,
  },
  {
    id: "tenders",
    label: "Salvage tenders",
    description: "Publish total-loss salvage lots and review bids",
    href: "/tenders",
    requiredPermission: "tender:view",
    icon: Gavel,
  },
  {
    id: "recovery",
    label: "Subrogation & recovery",
    description: "Track third-party recovery demands and counterparties",
    href: "/operations/recovery",
    requiredPermission: "recovery:view",
    icon: Scale,
  },
  {
    id: "settlements",
    label: "Settlement approvals",
    description: "Review and approve checker settlement queues",
    href: "/operations/settlements",
    requiredPermission: "settlement:approve",
    icon: CheckCheck,
  },
  {
    id: "premium-rules",
    label: "Premium rules",
    description: "Configure underwriting rate tables and deductibles",
    href: "/operations/premium-rules",
    requiredPermission: "premium-rule:manage",
    icon: SlidersHorizontal,
  },
  {
    id: "analytics",
    label: "Management analytics",
    description: "Inspect executive loss-ratio and SLA metrics",
    href: "/operations/analytics",
    requiredPermission: "analytics:view",
    icon: BarChart3,
  },
];

export interface QuickActionsProps {
  actions: DashboardQuickAction[];
}

export function QuickActions({ actions }: QuickActionsProps) {
  if (actions.length === 0) return null;

  return (
    <section className="space-y-3" aria-label="Quick actions">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-navy/65">
        Quick actions
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.id}
              href={action.href}
              className="group flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 transition hover:border-primary/40 hover:bg-mist"
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-navy/10 text-navy">
                  <Icon className="size-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-midnight group-hover:text-primary">
                    {action.label}
                  </p>
                  <p className="text-xs text-navy/65">{action.description}</p>
                </div>
              </div>
              <ArrowRight className="size-4 shrink-0 text-navy/40 transition group-hover:translate-x-0.5 group-hover:text-primary" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
