// @vitest-environment jsdom

import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import {
  buildOnboardingRequirementNote,
  mapModeQueryToChoice,
  mapPlanQueryToCode,
  type CompanyOnboardingChoice,
  type PlanOptionItem,
} from "./company-plan-option";
import { CompanyPlanChoice } from "./CompanyPlanChoice";

const SAMPLE_PLANS: PlanOptionItem[] = [
  {
    code: "starter",
    name: "Starter",
    monthlyPriceEtb: 12000,
    yearlyPriceEtb: 120000,
    trialEligible: true,
    trialDays: 14,
  },
  {
    code: "enterprise",
    name: "Enterprise",
    monthlyPriceEtb: 45000,
    yearlyPriceEtb: 450000,
    trialEligible: true,
    trialDays: 14,
  },
  {
    code: "custom",
    name: "Custom",
    monthlyPriceEtb: 0,
    yearlyPriceEtb: 0,
    trialEligible: false,
    trialDays: 0,
  },
];

describe("company-plan-option helpers", () => {
  it("maps query plan aliases consistently", () => {
    expect(mapPlanQueryToCode("essential")).toBe("starter");
    expect(mapPlanQueryToCode("professional")).toBe("business");
    expect(mapPlanQueryToCode("ENTERPRISE")).toBe("enterprise");
    expect(mapPlanQueryToCode("custom")).toBe("custom");
    expect(mapPlanQueryToCode(null)).toBe("starter");
  });

  it("maps mode query values and defaults custom plans to selected_plan", () => {
    expect(mapModeQueryToChoice("trial")).toBe("trial");
    expect(mapModeQueryToChoice("selected_plan")).toBe("selected_plan");
    expect(mapModeQueryToChoice("paid")).toBe("selected_plan");
    expect(mapModeQueryToChoice(null, "custom")).toBe("selected_plan");
    expect(mapModeQueryToChoice(null, "starter")).toBe("trial");
  });

  it("builds onboarding requirement notes while preserving extra applicant notes", () => {
    expect(
      buildOnboardingRequirementNote({
        choice: "trial",
        planCode: "starter",
        plans: SAMPLE_PLANS,
      })
    ).toBe("Onboarding choice: Start Free Trial (Starter, 14-day trial)");

    expect(
      buildOnboardingRequirementNote({
        choice: "selected_plan",
        planCode: "custom",
        plans: SAMPLE_PLANS,
        extraNote: "Need 15 branches and API access",
      })
    ).toBe(
      "Onboarding choice: Continue with Selected Plan (Custom)\nNeed 15 branches and API access"
    );
  });
});

describe("CompanyPlanChoice", () => {
  it("renders both options and switches cleanly between trial and selected plan", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const changes: Array<{ choice: CompanyOnboardingChoice; planCode: string }> = [];

    function Harness() {
      const [choice, setChoice] = useState<CompanyOnboardingChoice>("trial");
      const [planCode, setPlanCode] = useState("starter");
      return createElement(CompanyPlanChoice, {
        choice,
        onChoiceChange: (nextChoice) => {
          setChoice(nextChoice);
          changes.push({ choice: nextChoice, planCode });
        },
        selectedPlanCode: planCode,
        onPlanCodeChange: (nextPlan) => {
          setPlanCode(nextPlan);
          changes.push({ choice, planCode: nextPlan });
        },
        plans: SAMPLE_PLANS,
      });
    }

    const container = document.createElement("div");
    const root = createRoot(container);

    await act(async () => {
      root.render(createElement(Harness));
    });

    expect(container.textContent).toContain("Start Free Trial");
    expect(container.textContent).toContain("Continue with Selected Plan");
    expect(container.textContent).toContain("Trial plan preference");
    expect(container.textContent).toContain("12,000 ETB/mo");
    expect(container.textContent).toContain("12,000 ETB / month");
    expect(container.textContent).toContain("14-day free trial");
    expect(container.textContent).toContain("Platform Super Admin approval");
    expect(container.textContent).not.toContain("Actual usage");

    const selectedPlanRadio = container.querySelector<HTMLInputElement>(
      'input[type="radio"][value="selected_plan"]'
    );
    expect(selectedPlanRadio).not.toBeNull();

    await act(async () => {
      selectedPlanRadio!.click();
    });

    expect(container.textContent).toContain("Selected subscription plan");
    expect(container.textContent).toContain("12,000 ETB / month");
    expect(container.textContent).toContain("Custom (Negotiated)");

    const select = container.querySelector<HTMLSelectElement>("select");
    expect(select).not.toBeNull();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLSelectElement.prototype,
        "value"
      )?.set;
      setter?.call(select, "custom");
      select!.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(container.textContent).toContain("negotiated proposal");

    const trialRadio = container.querySelector<HTMLInputElement>(
      'input[type="radio"][value="trial"]'
    );
    await act(async () => {
      trialRadio!.click();
    });

    expect(container.textContent).toContain("Trial plan preference");
    expect(changes.some((c) => c.choice === "selected_plan")).toBe(true);
    expect(changes.some((c) => c.planCode === "starter")).toBe(true);

    await act(async () => {
      root.unmount();
    });
  });
});
