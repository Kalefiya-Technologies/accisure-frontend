"use client";

import React from "react";
import { CreditCard, Sparkles } from "lucide-react";
import {
  DEFAULT_PLAN_OPTIONS,
  findPlanOption,
  firstTrialEligiblePlanCode,
  formatPlanOptionLabel,
  type CompanyOnboardingChoice,
  type PlanOptionItem,
} from "./company-plan-option";

type CompanyPlanChoiceProps = {
  choice: CompanyOnboardingChoice;
  onChoiceChange: (choice: CompanyOnboardingChoice) => void;
  selectedPlanCode: string;
  onPlanCodeChange: (planCode: string) => void;
  plans?: PlanOptionItem[];
  name?: string;
  className?: string;
};

export function CompanyPlanChoice({
  choice,
  onChoiceChange,
  selectedPlanCode,
  onPlanCodeChange,
  plans,
  name = "onboardingChoice",
  className = "",
}: CompanyPlanChoiceProps) {
  const options = plans && plans.length > 0 ? plans : DEFAULT_PLAN_OPTIONS;
  const trialPlans = options.filter((plan) => plan.trialEligible);
  const activePlan = findPlanOption(options, selectedPlanCode);
  const fallbackTrialCode = firstTrialEligiblePlanCode(options);

  function selectChoice(nextChoice: CompanyOnboardingChoice) {
    onChoiceChange(nextChoice);
    if (nextChoice === "trial" && activePlan && !activePlan.trialEligible) {
      onPlanCodeChange(fallbackTrialCode);
    }
  }

  const trialDays =
    activePlan?.trialEligible && activePlan.trialDays > 0
      ? activePlan.trialDays
      : findPlanOption(options, fallbackTrialCode)?.trialDays || 14;

  return (
    <fieldset className={`space-y-3 ${className}`}>
      <legend className="text-sm font-semibold text-navy">
        How would you like to get started?
      </legend>

      <div className="grid gap-3 sm:grid-cols-2">
        <label
          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
            choice === "trial"
              ? "border-primary bg-primary/5 ring-1 ring-primary/20"
              : "border-navy/15 bg-card hover:border-primary/40"
          }`}
        >
          <input
            type="radio"
            name={name}
            value="trial"
            checked={choice === "trial"}
            onChange={() => selectChoice("trial")}
            className="mt-1 h-4 w-4 accent-primary"
          />
          <span className="min-w-0 space-y-1">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-navy">
              <Sparkles className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              Start Free Trial
            </span>
            <span className="block text-xs leading-relaxed text-navy/65">
              Test AcciSure first with a {trialDays}-day free trial before moving
              to a paid subscription.
            </span>
          </span>
        </label>

        <label
          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
            choice === "selected_plan"
              ? "border-primary bg-primary/5 ring-1 ring-primary/20"
              : "border-navy/15 bg-card hover:border-primary/40"
          }`}
        >
          <input
            type="radio"
            name={name}
            value="selected_plan"
            checked={choice === "selected_plan"}
            onChange={() => selectChoice("selected_plan")}
            className="mt-1 h-4 w-4 accent-primary"
          />
          <span className="min-w-0 space-y-1">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-navy">
              <CreditCard className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              Continue with Selected Plan
            </span>
            <span className="block text-xs leading-relaxed text-navy/65">
              Proceed with a chosen catalog plan, or request a custom proposal
              for your insurance company.
            </span>
          </span>
        </label>
      </div>

      {choice === "trial" ? (
        <div className="space-y-2 rounded-xl border border-navy/10 bg-page/70 p-3.5">
          <label className="block text-xs">
            <span className="mb-1 block font-medium text-navy">
              Trial plan preference
            </span>
            <select
              className="w-full rounded-lg border border-navy/15 bg-card px-3 py-2 text-sm text-navy"
              value={
                trialPlans.some((plan) => plan.code === activePlan?.code)
                  ? activePlan?.code
                  : fallbackTrialCode
              }
              onChange={(event) => onPlanCodeChange(event.target.value)}
            >
              {(trialPlans.length > 0 ? trialPlans : DEFAULT_PLAN_OPTIONS.filter((p) => p.trialEligible)).map(
                (plan) => (
                  <option key={plan.code} value={plan.code}>
                    {formatPlanOptionLabel(plan)}
                    {plan.trialDays > 0 ? ` · ${plan.trialDays}-day free trial` : ""}
                  </option>
                )
              )}
            </select>
          </label>
          {activePlan && activePlan.monthlyPriceEtb > 0 ? (
            <p className="text-xs text-navy/70">
              {activePlan.monthlyPriceEtb.toLocaleString("en-US")} ETB / month ·{" "}
              {activePlan.yearlyPriceEtb.toLocaleString("en-US")} ETB / year
            </p>
          ) : null}
          <p className="text-xs text-navy/60">
            No payment is collected during registration.
          </p>
        </div>
      ) : (
        <div className="space-y-2 rounded-xl border border-navy/10 bg-page/70 p-3.5">
          <label className="block text-xs">
            <span className="mb-1 block font-medium text-navy">
              Selected subscription plan
            </span>
            <select
              className="w-full rounded-lg border border-navy/15 bg-card px-3 py-2 text-sm text-navy"
              value={activePlan?.code ?? selectedPlanCode}
              onChange={(event) => onPlanCodeChange(event.target.value)}
            >
              {options.map((plan) => (
                <option key={plan.code} value={plan.code}>
                  {formatPlanOptionLabel(plan)}
                </option>
              ))}
            </select>
          </label>
          <p className="text-xs text-navy/60">
            {activePlan?.code === "custom"
              ? "Our team will follow up with a negotiated proposal. No payment is taken on this page."
              : activePlan && activePlan.monthlyPriceEtb > 0
                ? `${activePlan.monthlyPriceEtb.toLocaleString("en-US")} ETB / month · ${activePlan.yearlyPriceEtb.toLocaleString("en-US")} ETB / year. No payment is taken on this page.`
                : "Catalog prices load with the selected plan. No payment is taken on this page."}
          </p>
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-navy/55">
        Selecting an option records your registration preference only. Platform
        Super Admin approval and subscription management remain separate steps.
      </p>
    </fieldset>
  );
}
