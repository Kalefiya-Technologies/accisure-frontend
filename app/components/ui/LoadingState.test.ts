import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { LoadingSpinner, PageLoader } from "./LoadingState";

test("PageLoader does not show session-verification developer copy", () => {
  const html = renderToStaticMarkup(
    createElement(PageLoader, { label: "Loading" })
  );

  expect(html).not.toContain("Verifying session permissions");
  expect(html).not.toContain("Initializing the AcciSure");
  expect(html).not.toContain("fetching records");
});

test("PageLoader keeps a spinner without visible loading copy", () => {
  const html = renderToStaticMarkup(createElement(PageLoader));

  expect(html).toContain('role="status"');
  expect(html).toContain("sr-only");
  expect(html).not.toMatch(/<p[^>]*>Loading/);
  expect(html).not.toContain("Loading...");
});

test("PageLoader hides caller labels from visible markup", () => {
  const html = renderToStaticMarkup(
    createElement(PageLoader, { label: "Loading claims..." })
  );

  expect(html).not.toMatch(/<p[^>]*>Loading claims/);
  expect(html).toContain("sr-only");
  expect(html).toContain("Loading claims...");
});

test("LoadingSpinner default is spinner-only", () => {
  const html = renderToStaticMarkup(createElement(LoadingSpinner));

  expect(html).not.toContain("Loading...");
  expect(html).toContain("sr-only");
});
