"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  SelectDropdown,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { useNotifications } from "@/app/context/NotificationContext";
import type { Permission } from "@/app/lib/auth-types";
import { ASSESSMENT_SEVERITIES } from "@/app/lib/assessments-api";
import { fetchAiProviderStatus, suggestDamage, suggestFraud } from "@/app/lib/ai-api";
import { listEligibleInvestigators } from "@/app/lib/investigations-api";
import { isCompanyApiSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import { isRealInsurerScope } from "@/app/lib/insurer-scope";
import {
  saveAiAssessment,
  saveFraudCase,
  saveGarage,
  savePremiumRule,
  saveRecoveryCase,
  saveSettlement,
} from "@/app/lib/staff-workflow-store";
import {
  useScopedOpsState,
  useStaffInsurerScope,
} from "@/app/lib/use-staff-insurer";

const SECTION_META: Record<
  string,
  { title: string; permission: Permission; notify: string }
> = {
  garages: {
    title: "Register garage",
    permission: "garage:view",
    notify: "garage:view",
  },
  recovery: {
    title: "Open recovery case",
    permission: "recovery:manage",
    notify: "recovery:view",
  },
  settlements: {
    title: "Prepare settlement",
    permission: "settlement:create",
    notify: "settlement:approve",
  },
  "premium-rules": {
    title: "Add premium rule",
    permission: "premium-rule:manage",
    notify: "premium-rule:approve",
  },
  assessments: {
    title: "Record AI assessment",
    permission: "assessment:review",
    notify: "assessment:view",
  },
  investigations: {
    title: "Flag claim for review",
    permission: "claim:assign",
    notify: "investigation:view",
  },
};

export function WorkflowCreateForm({ section }: { section: string }) {
  const router = useRouter();
  const { accounts, currentUser } = useAuth();
  const insurerScope = useStaffInsurerScope();
  const { state: rawState } = useInsuranceOps();
  const state = useScopedOpsState(rawState);
  const { emitSystemNotification } = useNotifications();
  const { showToast } = useToast();
  const meta = SECTION_META[section];
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [remoteInvestigators, setRemoteInvestigators] = useState<
    Array<{ id: string; name: string }>
  >([]);

  useEffect(() => {
    if (section !== "investigations" || !isCompanyApiSession()) return;
    void listEligibleInvestigators()
      .then((rows) => setRemoteInvestigators(rows))
      .catch(() => setRemoteInvestigators([]));
  }, [section]);

  useEffect(() => {
    if (!isCompanyApiSession()) {
      setAiConfigured(false);
      return;
    }
    void fetchAiProviderStatus()
      .then((status) => setAiConfigured(status.configured))
      .catch(() => setAiConfigured(false));
  }, []);
  const [values, setValues] = useState<Record<string, string>>(() =>
    section === "premium-rules"
      ? ({
          productType: "Motor",
          coverageType: "Comprehensive",
          vehicleCategory: "Private",
          vehicleUsage: "Personal",
          rateType: "Percentage",
          deductibleType: "Fixed amount",
        } satisfies Record<string, string>)
      : section === "assessments"
        ? ({
            severity: "Moderate",
            confidence: "80",
          } satisfies Record<string, string>)
        : ({} as Record<string, string>)
  );

  const claimOptions = useMemo(
    () => [
      { value: "", label: "Select claim" },
      ...state.claims.map((claim) => ({
        value: claim.id,
        label: `${claim.referenceNumber} · ${claim.status}`,
      })),
    ],
    [state.claims]
  );

  const investigatorOptions = useMemo(
    () => [
      { value: "", label: "Assign later" },
      ...(isCompanyApiSession()
        ? remoteInvestigators.map((row) => ({ value: row.id, label: row.name }))
        : accounts
            .filter((account) =>
              (account.roles ?? [account.role]).includes(
                "Claims Fraud Investigator"
              )
            )
            .filter((account) => account.id !== currentUser?.id)
            .map((account) => ({
              value: account.id,
              label: `${account.firstName} ${account.lastName}`,
            }))),
    ],
    [accounts, currentUser?.id, remoteInvestigators]
  );

  if (!meta) {
    return (
      <RoleGuard requiredPermission="dashboard:view">
        <AppShell breadcrumbs={[{ label: "Not found" }]}>
          <AlertBanner type="error" message="This module does not support create." />
        </AppShell>
      </RoleGuard>
    );
  }

  function setField(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function fillDamageFromNvidia() {
    setError(null);
    if (!isCompanyApiSession()) {
      setError(
        "NVIDIA suggestions need a company sign-in. You can still type the fields."
      );
      return;
    }
    const claim = state.claims.find((entry) => entry.id === values.claimId);
    const accident = state.accidents.find(
      (entry) =>
        entry.id === (values.accidentId || claim?.accidentId)
    );
    const description = (
      accident?.description ||
      claim?.description ||
      values.explanation ||
      ""
    ).trim();
    if (description.length < 15) {
      setError(
        "Select a claim (or accident) with a description of at least 15 characters, or type an explanation first."
      );
      return;
    }
    setSuggesting(true);
    try {
      const photo = accident?.attachments.find((attachment) =>
        attachment.fileType === "image/jpeg" || attachment.fileType === "image/png"
      );
      const suggestion = await suggestDamage({
        description,
        notes: values.explanation?.trim() || undefined,
        ...(photo ? { attachmentId: photo.id } : {}),
      });
      setValues((current) => ({
        ...current,
        damageTypes: suggestion.damageTypes.join(", "),
        severity: suggestion.severity,
        confidence: suggestion.confidence,
        suggestedParts: suggestion.suggestedParts.join(", "),
        explanation: suggestion.explanation,
      }));
      showToast({
        type: "info",
        title: "NVIDIA suggestion filled",
        message: "Review and Accept, Edit or Reject. This does not settle the claim.",
      });
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setSuggesting(false);
    }
  }

  async function fillFraudFromNvidia() {
    setError(null);
    if (!isCompanyApiSession()) {
      setError(
        "NVIDIA risk signals need a company sign-in. You can still type the fields."
      );
      return;
    }
    const reasons = (values.reasons ?? "").trim();
    if (reasons.length < 10) {
      setError("Write why this claim was flagged (at least 10 characters) before asking NVIDIA.");
      return;
    }
    setSuggesting(true);
    try {
      const suggestion = await suggestFraud({
        reasons,
        notes: values.notes?.trim() || undefined,
      });
      setValues((current) => ({
        ...current,
        riskIndicators: suggestion.riskIndicators,
      }));
      showToast({
        type: "info",
        title: "NVIDIA risk signals filled",
        message: "Advisory only. They do not declare fraud or decide the claim.",
      });
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setSuggesting(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!currentUser || saving) return;
    setError(null);
    let result: { ok: boolean; error?: string; id?: string } = {
      ok: false,
      error: "Unsupported module.",
    };

    const scopedInsurer = isRealInsurerScope(insurerScope)
      ? insurerScope
      : undefined;

    if (section === "garages") {
      setSaving(true);
      result = await saveGarage(currentUser.id, {
        name: values.name ?? "",
        city: values.city ?? "",
        region: values.region ?? "",
        phone: values.phone ?? "",
        serviceCategories: values.serviceCategories ?? "",
        managerEmail: values.managerEmail ?? "",
      });
      setSaving(false);
    } else if (section === "recovery") {
      setSaving(true);
      result = await saveRecoveryCase(currentUser.id, {
        claimId: values.claimId ?? "",
        thirdParty: values.thirdParty ?? "",
        amountToRecover: Number(values.amountToRecover),
        correspondence: values.correspondence,
        insurerId: scopedInsurer,
      });
      setSaving(false);
    } else if (section === "settlements") {
      setSaving(true);
      result = await saveSettlement(currentUser.id, {
        claimId: values.claimId ?? "",
        kind: values.kind === "Repair-based" ? "Repair-based" : "Cash in lieu",
        amount: values.amount ?? "",
        breakdown: values.breakdown ?? "",
        payee: values.payee ?? "",
        insurerId: scopedInsurer,
      });
      setSaving(false);
    } else if (section === "premium-rules") {
      setSaving(true);
      result = await savePremiumRule(currentUser.id, {
        name: values.name ?? "",
        productType: values.productType ?? "Motor",
        coverageType: values.coverageType ?? "Comprehensive",
        vehicleCategory: values.vehicleCategory ?? "",
        vehicleUsage: values.vehicleUsage ?? "",
        effectiveDate: values.effectiveDate ?? "",
        effectiveEndDate: values.effectiveEndDate ?? "",
        baseRate: values.baseRate ?? "",
        rateType:
          values.rateType === "Fixed amount" ? "Fixed amount" : "Percentage",
        deductible: values.deductible ?? "",
        deductibleType:
          values.deductibleType === "Percentage"
            ? "Percentage"
            : "Fixed amount",
        riskLoading: values.riskLoading ?? "",
        discountConditions: values.discountConditions ?? "",
        minimumPremium: values.minimumPremium ?? "",
        maximumPremium: values.maximumPremium ?? "",
        description: values.description ?? "",
        insurerId: scopedInsurer,
      });
      setSaving(false);
    } else if (section === "assessments") {
      setSaving(true);
      result = await saveAiAssessment(currentUser.id, {
        claimId: values.claimId ?? "",
        accidentId: values.accidentId ?? "",
        suggestedParts: values.suggestedParts ?? "",
        damageTypes: values.damageTypes ?? "",
        severity: values.severity ?? "Moderate",
        confidence: values.confidence ?? "80",
        explanation: values.explanation ?? "",
        insurerId: scopedInsurer,
      });
      setSaving(false);
    } else if (section === "investigations") {
      if (
        (currentUser.roles ?? [currentUser.role]).includes(
          "Claims Fraud Investigator"
        )
      ) {
        setError(
          "Claims Officers assign flagged claims. Investigators do not open investigations for themselves."
        );
        return;
      }
      setSaving(true);
      result = await saveFraudCase(currentUser.id, {
        claimId: values.claimId ?? "",
        reasons: values.reasons ?? "",
        notes: values.notes ?? "",
        riskIndicators: values.riskIndicators ?? "",
        assignedInvestigatorId: values.assignedInvestigatorId ?? "",
        insurerId: scopedInsurer,
      });
      setSaving(false);
    }

    if (!result.ok) {
      setError(result.error ?? "Unable to save.");
      return;
    }

    emitSystemNotification({
      title: meta.title,
      message: "A new operational record is waiting for review.",
      type: "Assignment",
      relatedModule: section,
      relatedRecord: result.id ?? "",
      href: `/operations/${section}/${result.id}`,
      requiredPermission: meta.notify,
    });
    showToast({
      type: "success",
      title: "Saved",
      message: "The record was created. Lists stay empty until staff add data.",
    });
    router.push(`/operations/${section}`);
  }

  return (
    <RoleGuard requiredPermission={meta.permission}>
      <AppShell
        breadcrumbs={[
          { label: section, href: `/operations/${section}` },
          { label: "Create" },
        ]}
      >
        <form className="max-w-2xl space-y-4" onSubmit={handleSubmit}>
          <h1 className="font-display text-2xl text-navy">{meta.title}</h1>
          {error ? <AlertBanner type="error" message={error} /> : null}

          {(section === "recovery" ||
            section === "settlements" ||
            section === "assessments" ||
            section === "investigations") && (
            <SelectDropdown
              label="Claim"
              required
              value={values.claimId ?? ""}
              options={claimOptions}
              onChange={(event) => setField("claimId", event.target.value)}
            />
          )}

          {section === "garages" ? (
            <>
              <TextInput
                label="Garage name"
                required
                value={values.name ?? ""}
                onChange={(event) => setField("name", event.target.value)}
              />
              <TextInput
                label="City"
                required
                value={values.city ?? ""}
                onChange={(event) => setField("city", event.target.value)}
              />
              <TextInput
                label="Region"
                value={values.region ?? ""}
                onChange={(event) => setField("region", event.target.value)}
              />
              <TextInput
                label="Phone"
                required
                value={values.phone ?? ""}
                onChange={(event) => setField("phone", event.target.value)}
              />
              <TextInput
                label="Service categories"
                value={values.serviceCategories ?? ""}
                onChange={(event) =>
                  setField("serviceCategories", event.target.value)
                }
              />
              <TextInput
                label="Garage manager email"
                type="email"
                value={values.managerEmail ?? ""}
                onChange={(event) =>
                  setField("managerEmail", event.target.value)
                }
                helperText="Required in company server mode so the manager can claim this workshop."
              />
            </>
          ) : null}

          {section === "recovery" ? (
            <>
              <TextInput
                label="Responsible third party"
                required
                value={values.thirdParty ?? ""}
                onChange={(event) => setField("thirdParty", event.target.value)}
              />
              <TextInput
                label="Amount to recover"
                required
                value={values.amountToRecover ?? ""}
                onChange={(event) =>
                  setField("amountToRecover", event.target.value)
                }
              />
              <TextArea
                label="Notice / correspondence"
                value={values.correspondence ?? ""}
                onChange={(event) =>
                  setField("correspondence", event.target.value)
                }
              />
            </>
          ) : null}

          {section === "settlements" ? (
            <>
              <SelectDropdown
                label="Settlement kind"
                value={values.kind ?? "Cash in lieu"}
                options={[
                  { value: "Cash in lieu", label: "Cash in lieu" },
                  { value: "Repair-based", label: "Repair-based" },
                ]}
                onChange={(event) => setField("kind", event.target.value)}
              />
              <TextInput
                label="Amount"
                required
                value={values.amount ?? ""}
                onChange={(event) => setField("amount", event.target.value)}
              />
              <TextArea
                label="Breakdown"
                value={values.breakdown ?? ""}
                onChange={(event) => setField("breakdown", event.target.value)}
              />
              <TextInput
                label="Payee (customer or garage)"
                value={values.payee ?? ""}
                onChange={(event) => setField("payee", event.target.value)}
              />
            </>
          ) : null}

          {section === "premium-rules" ? (
            <>
              <AlertBanner
                type="info"
                title="Draft until approved"
                message="Saving creates a draft rule. Version is assigned automatically. Submit for approval; an authorized Insurance Manager or Officer must activate it. You cannot activate your own rules."
              />

              <section className="space-y-3 rounded-lg border border-border bg-page/40 p-4">
                <h2 className="text-sm font-semibold text-navy">A. Basic information</h2>
                <TextInput
                  label="Rule name"
                  required
                  value={values.name ?? ""}
                  onChange={(event) => setField("name", event.target.value)}
                  helperText="Name of the pricing rule."
                />
                <SelectDropdown
                  label="Product type"
                  required
                  value={values.productType ?? "Motor"}
                  options={[
                    { value: "Motor", label: "Motor" },
                    { value: "Motor Fleet", label: "Motor Fleet" },
                  ]}
                  onChange={(event) => setField("productType", event.target.value)}
                />
                <TextInput
                  label="Rule version"
                  value="Auto-generated on save"
                  disabled
                  helperText="Assigned automatically when the rule is created or revised."
                />
                <TextArea
                  label="Description"
                  value={values.description ?? ""}
                  onChange={(event) => setField("description", event.target.value)}
                  rows={3}
                  helperText="Purpose and conditions of this rule."
                />
              </section>

              <section className="space-y-3 rounded-lg border border-border bg-page/40 p-4">
                <h2 className="text-sm font-semibold text-navy">B. Applicability</h2>
                <SelectDropdown
                  label="Vehicle category"
                  required
                  value={values.vehicleCategory ?? "Private"}
                  options={[
                    { value: "Private", label: "Private" },
                    { value: "Commercial", label: "Commercial" },
                    { value: "Motorcycle", label: "Motorcycle" },
                    { value: "Bus", label: "Bus" },
                    { value: "Truck", label: "Truck" },
                  ]}
                  onChange={(event) =>
                    setField("vehicleCategory", event.target.value)
                  }
                />
                <SelectDropdown
                  label="Vehicle usage"
                  value={values.vehicleUsage ?? "Personal"}
                  options={[
                    { value: "Personal", label: "Personal" },
                    { value: "Business", label: "Business" },
                    { value: "Hire", label: "Hire" },
                  ]}
                  onChange={(event) => setField("vehicleUsage", event.target.value)}
                />
                <SelectDropdown
                  label="Coverage type"
                  required
                  value={values.coverageType ?? "Comprehensive"}
                  options={[
                    { value: "Comprehensive", label: "Comprehensive" },
                    { value: "Third Party", label: "Third Party" },
                    {
                      value: "Third Party Fire & Theft",
                      label: "Third Party Fire & Theft",
                    },
                  ]}
                  onChange={(event) =>
                    setField("coverageType", event.target.value)
                  }
                />
              </section>

              <section className="space-y-3 rounded-lg border border-border bg-page/40 p-4">
                <h2 className="text-sm font-semibold text-navy">
                  C. Premium calculation
                </h2>
                <TextInput
                  label="Base rate"
                  required
                  value={values.baseRate ?? ""}
                  onChange={(event) => setField("baseRate", event.target.value)}
                />
                <SelectDropdown
                  label="Rate type"
                  required
                  value={values.rateType ?? "Percentage"}
                  options={[
                    { value: "Percentage", label: "Percentage" },
                    { value: "Fixed amount", label: "Fixed amount" },
                  ]}
                  onChange={(event) => setField("rateType", event.target.value)}
                />
                <TextInput
                  label="Deductible"
                  value={values.deductible ?? ""}
                  onChange={(event) => setField("deductible", event.target.value)}
                />
                <SelectDropdown
                  label="Deductible type"
                  value={values.deductibleType ?? "Fixed amount"}
                  options={[
                    { value: "Fixed amount", label: "Fixed amount" },
                    { value: "Percentage", label: "Percentage" },
                  ]}
                  onChange={(event) =>
                    setField("deductibleType", event.target.value)
                  }
                />
                <TextArea
                  label="Risk loading"
                  value={values.riskLoading ?? ""}
                  onChange={(event) => setField("riskLoading", event.target.value)}
                  rows={2}
                  helperText="Additional premium for applicable risk factors."
                />
                <TextArea
                  label="Discount"
                  value={values.discountConditions ?? ""}
                  onChange={(event) =>
                    setField("discountConditions", event.target.value)
                  }
                  rows={2}
                  helperText="Permitted premium reductions."
                />
                <TextInput
                  label="Minimum premium"
                  value={values.minimumPremium ?? ""}
                  onChange={(event) =>
                    setField("minimumPremium", event.target.value)
                  }
                />
                <TextInput
                  label="Maximum premium"
                  value={values.maximumPremium ?? ""}
                  onChange={(event) =>
                    setField("maximumPremium", event.target.value)
                  }
                />
              </section>

              <section className="space-y-3 rounded-lg border border-border bg-page/40 p-4">
                <h2 className="text-sm font-semibold text-navy">D. Validity</h2>
                <TextInput
                  label="Effective date"
                  type="date"
                  required
                  value={values.effectiveDate ?? ""}
                  onChange={(event) =>
                    setField("effectiveDate", event.target.value)
                  }
                />
                <TextInput
                  label="Expiry date"
                  type="date"
                  value={values.effectiveEndDate ?? ""}
                  onChange={(event) =>
                    setField("effectiveEndDate", event.target.value)
                  }
                  helperText="When the rule stops being effective."
                />
              </section>
            </>
          ) : null}

          {section === "assessments" ? (
            <>
              <AlertBanner
                type="info"
                title="NVIDIA is assistive only"
                message="Ask NVIDIA to fill suggestion fields. You still Accept, Edit or Reject. This never approves or settles the claim."
              />
              {isCompanyApiSession() && aiConfigured === false ? (
                <p className="text-xs text-navy/70">
                  NVIDIA API is not configured on the server. Enter assessment fields
                  manually.
                </p>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  loading={suggesting}
                  disabled={isCompanyApiSession() && aiConfigured === null}
                  onClick={() => void fillDamageFromNvidia()}
                >
                  Fill with NVIDIA suggestion
                </Button>
              )}
              <TextInput
                label="Accident ID"
                value={values.accidentId ?? ""}
                onChange={(event) => setField("accidentId", event.target.value)}
              />
              <TextInput
                label="Suggested damaged parts"
                value={values.suggestedParts ?? ""}
                onChange={(event) =>
                  setField("suggestedParts", event.target.value)
                }
              />
              <TextInput
                label="Damage types"
                value={values.damageTypes ?? ""}
                onChange={(event) => setField("damageTypes", event.target.value)}
              />
              <SelectDropdown
                label="Severity"
                required
                value={values.severity ?? "Moderate"}
                options={ASSESSMENT_SEVERITIES.map((value) => ({
                  value,
                  label: value,
                }))}
                onChange={(event) => setField("severity", event.target.value)}
              />
              <TextInput
                label="AI confidence"
                value={values.confidence ?? ""}
                onChange={(event) => setField("confidence", event.target.value)}
              />
              <TextArea
                label="Explanation"
                value={values.explanation ?? ""}
                onChange={(event) => setField("explanation", event.target.value)}
              />
            </>
          ) : null}

          {section === "investigations" ? (
            <>
              <AlertBanner
                type="info"
                title="Assignment policy"
                message="An Insurance Claims Officer or Claims Manager flags the claim and assigns a Claims Fraud Investigator. Investigators do not assign cases to themselves. AI risk indicators support review and do not declare fraud."
              />
              <TextArea
                label="Why this claim was flagged"
                required
                value={values.reasons ?? ""}
                onChange={(event) => setField("reasons", event.target.value)}
              />
              {isCompanyApiSession() && aiConfigured === false ? (
                <p className="text-xs text-navy/70">
                  NVIDIA API is not configured. Type risk indicators yourself.
                </p>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  loading={suggesting}
                  disabled={isCompanyApiSession() && aiConfigured === null}
                  onClick={() => void fillFraudFromNvidia()}
                >
                  Fill NVIDIA risk indicators
                </Button>
              )}
              <TextArea
                label="AI risk indicators"
                helperText="Optional NVIDIA signals only. Do not treat these as a fraud finding."
                value={values.riskIndicators ?? ""}
                onChange={(event) => setField("riskIndicators", event.target.value)}
              />
              <SelectDropdown
                label="Assign Claims Fraud Investigator"
                value={values.assignedInvestigatorId ?? ""}
                options={investigatorOptions}
                onChange={(event) =>
                  setField("assignedInvestigatorId", event.target.value)
                }
              />
              <TextArea
                label="Assignment notes"
                value={values.notes ?? ""}
                onChange={(event) => setField("notes", event.target.value)}
              />
            </>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push(`/operations/${section}`)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Save
            </Button>
          </div>
        </form>
      </AppShell>
    </RoleGuard>
  );
}
