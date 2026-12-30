import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { DashboardChartConfig } from "@/app/lib/dashboard-types";
import { OperationsCharts } from "./OperationsCharts";

const claimStatus: DashboardChartConfig = {
  id: "claim-status",
  title: "Claim status",
  subtitle: "Open and decided claims as of today",
  type: "donut",
  requiredPermission: "claim:view",
  points: [{ label: "Approved", value: 2, tone: "success" }],
};

const openWork: DashboardChartConfig = {
  id: "open-work",
  title: "Open work",
  subtitle: "Items waiting in operational queues",
  type: "bar-horizontal",
  requiredPermission: "dashboard:view",
  points: [{ label: "Verification", value: 3, tone: "warning" }],
};

test("renders nothing when there are no charts", () => {
  expect(
    renderToStaticMarkup(createElement(OperationsCharts, { charts: [] }))
  ).toBe("");
});

const intake: DashboardChartConfig = {
  id: "intake",
  title: "Accident and claim trends",
  subtitle: "Reports opened by month",
  type: "area",
  requiredPermission: "accident:view",
  points: [],
  series: [
    {
      id: "accidents",
      label: "Accidents",
      tone: "info",
      points: [
        { label: "2026-11", value: 1, tone: "info" },
        { label: "2026-12", value: 0, tone: "info" },
      ],
    },
    {
      id: "claims",
      label: "Claims",
      tone: "accent",
      points: [
        { label: "2026-11", value: 0, tone: "accent" },
        { label: "2026-12", value: 2, tone: "accent" },
      ],
    },
  ],
};

test("renders claim status, open work, and dual-series intake", () => {
  const markup = renderToStaticMarkup(
    createElement(OperationsCharts, {
      charts: [claimStatus, openWork, intake],
    })
  );
  expect(markup).toContain("Claim status");
  expect(markup).toContain("Approved");
  expect(markup).toContain("Open work");
  expect(markup).toContain("Verification");
  expect(markup).toContain("Horizontal bar");
  expect(markup).toContain("Accident and claim trends");
  expect(markup).toContain("Accidents");
  expect(markup).toContain("Claims");
});
