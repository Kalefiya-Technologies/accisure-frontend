import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";

vi.mock("./Reveal", () => ({
  Reveal: ({ children }: { children?: unknown }) => children,
}));

import { DamageAssessmentDemo } from "./DamageAssessmentDemo";

test("damage review shows real surveyor values instead of Later placeholders", () => {
  const html = renderToStaticMarkup(createElement(DamageAssessmentDemo));

  expect(html).not.toMatch(/\bLater\b/);
  expect(html).not.toContain("In view");
  expect(html).toContain("Damage types");
  expect(html).toContain("Front bumper");
  expect(html).toContain("Moderate");
});
