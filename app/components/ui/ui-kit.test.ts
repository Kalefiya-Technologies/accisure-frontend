import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import {
  ActionButton,
  ConfirmDialog,
  DataTable,
  DateRangeFilter,
  Pagination,
  PasswordInput,
  TextInput,
  type ConfirmIntent,
  type StandardActionIntent,
} from "./index";

const LEGACY_CONFIRM_LABELS: Record<ConfirmIntent, string> = {
  danger: "Danger",
  warning: "Warning",
  primary: "Primary",
  success: "Success",
};

test("keeps the exported confirmation intent contract exhaustive for legacy consumers", () => {
  expect(Object.keys(LEGACY_CONFIRM_LABELS)).toEqual([
    "danger", "warning", "primary", "success",
  ]);
});

test.each<StandardActionIntent>([
  "save", "cancel", "edit", "delete", "view", "submit", "approve", "reject",
])("provides an accessible name for the icon-only %s action", (intent) => {
  const markup = renderToStaticMarkup(createElement(ActionButton, { intent, iconOnly: true }));
  expect(markup).toContain(`aria-label="${intent[0].toUpperCase()}${intent.slice(1)}"`);
});

test("connects the inline validation message to the field without dropping an external description", () => {
  const markup = renderToStaticMarkup(createElement(TextInput, {
    id: "reference",
    label: "Claim reference",
    error: "Enter a claim reference",
    "aria-describedby": "extra",
  }));
  expect(markup).toContain('for="reference"');
  expect(markup).toContain('aria-invalid="true"');
  expect(markup).toContain('aria-describedby="extra reference-feedback"');
  expect(markup).toMatch(/id="reference-feedback"[^>]*>Enter a claim reference</);
});

test("uses a sufficiently dark border for enabled fields", () => {
  const markup = renderToStaticMarkup(createElement(TextInput, {
    id: "reference",
    label: "Claim reference",
  }));
  expect(markup).toContain("border-slate-500");
  expect(markup).not.toContain("border-slate-400");
});

test("uses a sufficiently dark border for the enabled date range trigger", () => {
  const markup = renderToStaticMarkup(createElement(DateRangeFilter, {
    value: {
      preset: "all",
      from: "",
      to: "",
      timezone: "UTC",
    },
    onApply() {},
  }));
  expect(markup).toContain("border-slate-500");
  expect(markup).not.toContain("border-slate-400");
});

test("masks passwords initially and exposes a show-password control", () => {
  const markup = renderToStaticMarkup(createElement(PasswordInput, { label: "Password" }));
  expect(markup).toContain('type="password"');
  expect(markup).toMatch(/<button[^>]+aria-label="Show password"/);
});

test("gives delete and approve confirmations distinct treatments while retaining legacy intents", () => {
  function confirmation(intent: Parameters<typeof ConfirmDialog>[0]["intent"]) {
    return renderToStaticMarkup(createElement(ConfirmDialog, {
      open: true,
      title: "Confirmation",
      description: "Review this action.",
      intent,
      onConfirm() {},
      onCancel() {},
    }));
  }
  expect(confirmation("delete")).toContain("bg-red-700");
  expect(confirmation("approve")).toContain("bg-emerald-700");
  expect(confirmation("danger")).toContain("bg-red-700");
  expect(confirmation("success")).toContain("bg-emerald-700");
});

test("keeps the data table in a keyboard-reachable horizontal scroll region", () => {
  const markup = renderToStaticMarkup(createElement(DataTable<string>, {
    data: ["CLM-102"],
    columns: [{ key: "reference", header: "Reference", render: (row) => row }],
    keyExtractor: (row) => row,
  }));
  expect(markup).toMatch(/<div[^>]*role="region"[^>]*aria-label="Data table"[^>]*tabindex="0"[^>]*class="[^"]*overflow-x-auto/);
  expect(markup).toContain("<table");
});

test("keeps the pagination controls on one line inside a horizontal scroll container", () => {
  const markup = renderToStaticMarkup(createElement(Pagination, {
    currentPage: 5,
    totalItems: 100,
    pageSize: 10,
    onPageChange() {},
  }));
  expect(markup).toMatch(/<nav[^>]*aria-label="Pagination"[^>]*class="[^"]*overflow-x-auto/);
  expect(markup).toContain("w-max");
  expect(markup).toMatch(/aria-current="page"[^>]*>5</);
});
