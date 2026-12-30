"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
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
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import {
  nestDeletePlan,
  nestListPlans,
  nestSetPlanActive,
  nestUpsertPlan,
  type NestBillingPlan,
} from "@/app/lib/billing-api";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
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
  maxUsers: "",
  maxCustomers: "",
  maxClaimsPerMonth: "",
  maxBranches: "",
  maxStorageMb: "",
  modulesText: "",
  supportLevel: "",
  trialEligible: true,
  publicCatalog: true,
  featuresText: "",
  active: true,
};

function fromNest(row: NestBillingPlan): PlatformSubscriptionPlan {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    monthlyPriceEtb: row.monthlyPriceEtb,
    yearlyPriceEtb: row.yearlyPriceEtb,
    companyLimit: row.companyLimit,
    maxUsers: row.maxUsers,
    maxCustomers: row.maxCustomers,
    maxClaimsPerMonth: row.maxClaimsPerMonth,
    maxBranches: row.maxBranches,
    maxStorageMb: row.maxStorageMb,
    modules: row.modules,
    supportLevel: row.supportLevel,
    trialEligible: row.trialEligible,
    publicCatalog: row.publicCatalog,
    features: row.features,
    active: row.active,
    updatedAt: row.updatedAt,
  };
}

export default function PlatformPlansPage() {
  const { showToast } = useToast();
  const nestOn = isBackendAuthConfigured();
  const [plans, setPlans] = useState<PlatformSubscriptionPlan[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!nestOn) {
      setPlans(readSubscriptionPlans());
      return;
    }
    setPlans((await nestListPlans()).map(fromNest));
  }, [nestOn]);

  useEffect(() => {
    void refresh().catch((error) => {
      showToast({ type: "error", title: "Unable to load plans", message: nestErrorMessage(error) });
    });
  }, [refresh, showToast]);

  function editPlan(plan: PlatformSubscriptionPlan) {
    setForm({
      id: plan.id,
      code: plan.code,
      name: plan.name,
      description: plan.description,
      monthlyPriceEtb: String(plan.monthlyPriceEtb),
      yearlyPriceEtb: String(plan.yearlyPriceEtb),
      companyLimit: plan.companyLimit == null ? "" : String(plan.companyLimit),
      maxUsers: plan.maxUsers == null ? "" : String(plan.maxUsers),
      maxCustomers: plan.maxCustomers == null ? "" : String(plan.maxCustomers),
      maxClaimsPerMonth: plan.maxClaimsPerMonth == null ? "" : String(plan.maxClaimsPerMonth),
      maxBranches: plan.maxBranches == null ? "" : String(plan.maxBranches),
      maxStorageMb: plan.maxStorageMb == null ? "" : String(plan.maxStorageMb),
      modulesText: (plan.modules ?? []).join("\n"),
      supportLevel: plan.supportLevel ?? "",
      trialEligible: plan.trialEligible ?? true,
      publicCatalog: plan.publicCatalog ?? true,
      featuresText: plan.features.join("\n"),
      active: plan.active,
    });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const payload = {
      id: form.id || undefined,
      code: form.code,
      name: form.name,
      description: form.description,
      monthlyPriceEtb: Number(form.monthlyPriceEtb),
      yearlyPriceEtb: Number(form.yearlyPriceEtb),
      companyLimit: form.companyLimit.trim() ? Number(form.companyLimit) : null,
      maxUsers: form.maxUsers.trim() ? Number(form.maxUsers) : null,
      maxCustomers: form.maxCustomers.trim() ? Number(form.maxCustomers) : null,
      maxClaimsPerMonth: form.maxClaimsPerMonth.trim() ? Number(form.maxClaimsPerMonth) : null,
      maxBranches: form.maxBranches.trim() ? Number(form.maxBranches) : null,
      maxStorageMb: form.maxStorageMb.trim() ? Number(form.maxStorageMb) : null,
      modules: form.modulesText.split(/[\n,]/).map((item) => item.trim()).filter(Boolean),
      supportLevel: form.supportLevel,
      trialEligible: form.trialEligible,
      publicCatalog: form.publicCatalog,
      features: form.featuresText.split("\n"),
      active: form.active,
    };
    setBusy(true);
    try {
      if (nestOn) {
        await nestUpsertPlan(payload);
        await refresh();
      } else {
        setPlans(upsertSubscriptionPlan(payload));
      }
      setForm(EMPTY_FORM);
      showToast({
        type: "success",
        title: form.id ? "Plan updated" : "Plan created",
        message: "Subscription packages are separate from company billing assignments.",
      });
    } catch (error) {
      showToast({ type: "error", title: "Unable to save plan", message: nestErrorMessage(error) });
    } finally {
      setBusy(false);
    }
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
            disabled={busy}
            onClick={() => {
              void (async () => {
                setBusy(true);
                try {
                  if (nestOn) {
                    await nestSetPlanActive(row.id, !row.active);
                    await refresh();
                  } else {
                    setPlans(setSubscriptionPlanActive(row.id, !row.active));
                  }
                  showToast({
                    type: "success",
                    title: row.active ? "Plan deactivated" : "Plan activated",
                    message: row.name,
                  });
                } catch (error) {
                  showToast({
                    type: "error",
                    title: "Unable to update plan",
                    message: nestErrorMessage(error),
                  });
                } finally {
                  setBusy(false);
                }
              })();
            }}
          >
            {row.active ? "Deactivate" : "Activate"}
          </Button>
          <Button
            variant="outline"
            size="xs"
            disabled={busy}
            onClick={() => {
              void (async () => {
                setBusy(true);
                try {
                  if (nestOn) {
                    await nestDeletePlan(row.id);
                    await refresh();
                  } else {
                    setPlans(deleteSubscriptionPlan(row.id));
                  }
                  if (form.id === row.id) setForm(EMPTY_FORM);
                  showToast({ type: "info", title: "Plan removed", message: row.name });
                } catch (error) {
                  showToast({
                    type: "error",
                    title: "Unable to remove plan",
                    message: nestErrorMessage(error),
                  });
                } finally {
                  setBusy(false);
                }
              })();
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
                placeholder="Business"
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
              <TextInput
                label="Employee accounts"
                type="number"
                min={0}
                value={form.maxUsers}
                onChange={(event) => setForm((prev) => ({ ...prev, maxUsers: event.target.value }))}
              />
              <TextInput
                label="Customer limit"
                type="number"
                min={0}
                value={form.maxCustomers}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, maxCustomers: event.target.value }))
                }
              />
              <TextInput
                label="Claims per month"
                type="number"
                min={0}
                value={form.maxClaimsPerMonth}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, maxClaimsPerMonth: event.target.value }))
                }
              />
              <TextInput
                label="Branch limit"
                type="number"
                min={0}
                value={form.maxBranches}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, maxBranches: event.target.value }))
                }
              />
              <TextInput
                label="Storage (MB)"
                type="number"
                min={0}
                value={form.maxStorageMb}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, maxStorageMb: event.target.value }))
                }
              />
              <TextInput
                label="Support level"
                value={form.supportLevel}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, supportLevel: event.target.value }))
                }
              />
              <div className="flex flex-col justify-end gap-2 pb-1">
                <CheckboxField
                  label="Package is active / offerable"
                  checked={form.active}
                  onChange={(checked) => setForm((prev) => ({ ...prev, active: checked }))}
                />
                <CheckboxField
                  label="Trial eligible"
                  checked={form.trialEligible}
                  onChange={(checked) => setForm((prev) => ({ ...prev, trialEligible: checked }))}
                />
                <CheckboxField
                  label="Show on public pricing"
                  checked={form.publicCatalog}
                  onChange={(checked) => setForm((prev) => ({ ...prev, publicCatalog: checked }))}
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
              label="Modules (one per line or comma-separated)"
              value={form.modulesText}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, modulesText: event.target.value }))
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
            <Button type="submit" disabled={busy}>
              {form.id ? "Save package" : "Create package"}
            </Button>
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
