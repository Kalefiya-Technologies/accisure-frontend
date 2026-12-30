import { describe, expect, it } from "vitest";
import { normalizeInviteToken, normalizeOtpCode } from "./invite-token";

describe("normalizeInviteToken", () => {
  const raw = "abcdefghijklmnopqrstuvwxyz012345";

  it("strips wrapping whitespace and line breaks from a pasted token", () => {
    expect(normalizeInviteToken(`  ${raw}\n`)).toBe(raw);
    expect(normalizeInviteToken(`${raw.slice(0, 16)}\n${raw.slice(16)}`)).toBe(
      raw
    );
  });

  it("extracts the token from a full invitation URL", () => {
    expect(
      normalizeInviteToken(`https://localhost/invite/accept?token=${raw}`)
    ).toBe(raw);
  });
});

describe("normalizeOtpCode", () => {
  it("strips spaces from a typed 6-digit code", () => {
    expect(normalizeOtpCode("12 34 56")).toBe("123456");
  });
});
