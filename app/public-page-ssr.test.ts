import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const appDir = dirname(fileURLToPath(import.meta.url));

function readAppFile(relativePath: string): string {
  return readFileSync(join(appDir, relativePath), "utf8");
}

test.each([
  ["verify-otp/page.tsx", "Loading..."],
  ["verify-email/page.tsx", "Loading..."],
  ["reset-password/page.tsx", "Loading..."],
  ["insurer-apply/page.tsx", "Loading application..."],
  ["invite/accept/page.tsx", "Loading invitation..."],
])("%s does not ship a %s fallback", (relativePath, leftover) => {
  const source = readAppFile(relativePath);
  expect(source).not.toContain(leftover);
  if (relativePath !== "invite/accept/page.tsx") {
    expect(source).not.toContain("Suspense");
  }
});

test("RoleGuard does not ship initializing or access-check copy", () => {
  const source = readAppFile("components/auth/RoleGuard.tsx");
  expect(source).not.toContain("Initializing the AcciSure platform");
  expect(source).not.toContain("Verifying access permissions");
});
