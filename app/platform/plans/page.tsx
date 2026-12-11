"use client";

import { FormEvent, useEffect, useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  Button,
  CheckboxField,
  DataTable,
  type DataTableColumn,
  PageHeader,
  StatusBadge,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import {
  deleteSubscriptionPlan,
  readSubscriptionPlans,
  setSubscriptionPlanActive,
  upsertSubscriptionPlan,
  type PlatformSubscriptionPlan,
} from "@/app/lib/platform-subscription-plans";

const EMPTY_FORM = {
  id: "",
  code: "",
  name: "",
  description: "",
  monthlyPriceEtb: "0",
  yearlyPriceEtb: "0",
  companyLimit: "",
  featuresText: "",
  active: true,
};

export default function PlatformPlansPage() {
  const { showToast } = useToast();
  const [plans, setPlans] = useState<PlatformSubscriptionPlan[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    setPlans(readSubscriptionPlans());
  }, []);

  function editPlan(plan: PlatformSubscriptionPlan) {
    setForm({
      id: plan.id,
      code: plan.code,
      name: plan.name,
      description: plan.description,
      monthlyPriceEtb: String(plan.monthlyPriceEtb),
      yearlyPriceEtb: String(plan.yearlyPriceEtb),
      companyLimit: plan.companyLimit == null ? "" : String(plan.companyLimit),
      featuresText: plan.features.join("\n"),
      active: plan.active,
    });
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const next = upsertSubscriptionPlan({
      id: form.id || undefined,
      code: form.code,
      name: form.name,
      description: form.description,
      monthlyPriceEtb: Number(form.monthlyPriceEtb),
      yearlyPriceEtb: Number(form.yearlyPriceEtb),
      companyLimit: form.companyLimit.trim() ? Number(form.companyLimit) : null,
      features: form.featuresText.split("\n"),
      active: form.active,
    });
    setPlans(next);
    setForm(EMPTY_FORM);
    showToast({
      type: "success",
      title: form.id ? "Plan updated" : "Plan created",
      message: "Subscription packages are separate from company billing assignments.",
    });
  }

  const columns: DataTableColumn<PlatformSubscriptionPlan>[] = [
    {
      key: "name",
      header: "Package",
      render: (row) => (
        <div>
          <p className="font-semibold text-navy">{row.name}</p>
          <p className="text-[11px] text-navy/55">Code {row.code}</p>
        </div>
      ),
    },
    {
      key: "price",
      header: "Pricing (ETB)",
      render: (row) => (
        <span className="text-sm text-navy/80">
          {row.monthlyPriceEtb.toLocaleString()}/mo · {row.yearlyPriceEtb.toLocaleString()}/yr
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.active ? "Active" : "Inactive"} showDot />,
    },
    {
      key: "actions",
      header: "Manage",
      align: "right",
      render: (row) => (
        <div className="flex justify-end gap-1.5">
          <Button variant="outline" size="xs" onClick={() => editPlan(row)}>
            Edit
          </Button>
          <Button
            variant="outline"
            size="xs"
            onClick={() => {
              setPlans(setSubscriptionPlanActive(row.id, !row.active));
              showToast({
                type: "success",
                title: row.active ? "Plan deactivated" : "Plan activated",
                message: row.name,
              });
            }}
          >
            {row.active ? "Deactivate" : "Activate"}
          </Button>
          <Button
            variant="outline"
            size="xs"
            onClick={() => {
              setPlans(deleteSubscriptionPlan(row.id));
              if (form.id === row.id) setForm(EMPTY_FORM);
              showToast({
                type: "info",
                title: "Plan removed",
                message: row.name,
              });
            }}
          >
            Remove
          </Button>
        </div>
      ),
    },
  ];

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "Subscription Plans" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Subscription Plans"
            description="Create and manage the packages AcciSure offers to insurance companies. Company assignments and payments stay under Subscriptions & Billing."
          />

          <form onSubmit={onSubmit} className={`${panel} space-y-4 p-5`}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-navy">
                {form.id ? "Edit package" : "New package"}
              </h2>
              {form.id && (
                <Button type="button" variant="outline" size="sm" onClick={() => setForm(EMPTY_FORM)}>
                  Cancel edit
                </Button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput
                label="Code"
                value={form.code}
                onChange={(event) => setForm((prev) => ({ ...prev, code: event.target.value }))}
                placeholder="Professional"
                required
              />
              <TextInput
                label="Display name"
                value={form.name}
                onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                required
              />
              <TextInput
                label="Monthly price (ETB)"
                type="number"
                min={0}
                value={form.monthlyPriceEtb}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, monthlyPriceEtb: event.target.value }))
                }
                required
              />
              <TextInput
                label="Yearly price (ETB)"
                type="number"
                min={0}
                value={form.yearlyPriceEtb}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, yearlyPriceEtb: event.target.value }))
                }
                required
              />
              <TextInput
                label="Company / branch limit (blank = unlimited)"
                type="number"
                min={1}
                value={form.companyLimit}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, companyLimit: event.target.value }))
                }
              />
              <div className="flex items-end pb-1">
                <CheckboxField
                  label="Package is active / offerable"
                  checked={form.active}
                  onChange={(checked) => setForm((prev) => ({ ...prev, active: checked }))}
                />
              </div>
            </div>
            <TextArea
              label="Description"
              value={form.description}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, description: event.target.value }))
              }
              rows={2}
            />
            <TextArea
              label="Features (one per line)"
              value={form.featuresText}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, featuresText: event.target.value }))
              }
              rows={4}
            />
            <Button type="submit">{form.id ? "Save package" : "Create package"}</Button>
          </form>

          <DataTable
            data={plans}
            columns={columns}
            keyExtractor={(row) => row.id}
            emptyTitle="No subscription packages"
            emptyDescription="Create the packages insurers can subscribe to."
          />
        </div>
      </AppShell>
    </RoleGuard>
  );
}
