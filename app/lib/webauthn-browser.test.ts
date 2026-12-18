import { describe, expect, it } from "vitest";
import {
  arrayBufferToBase64Url,
  base64UrlToArrayBuffer,
  formatPasskeyError,
  toPublicKeyCreationOptions,
  toPublicKeyRequestOptions,
} from "./webauthn-browser";

describe("webauthn-browser helpers", () => {
  it("round-trips base64url bytes without padding", () => {
    const raw = new Uint8Array([0xfb, 0xff, 0x00, 0x10, 0x42]);
    const encoded = arrayBufferToBase64Url(raw);
    expect(encoded).not.toMatch(/[+/=]/);
    const decoded = new Uint8Array(base64UrlToArrayBuffer(encoded));
    expect(Array.from(decoded)).toEqual(Array.from(raw));
  });

  it("converts registration options JSON into ArrayBuffer fields", () => {
    const challenge = arrayBufferToBase64Url(new Uint8Array([1, 2, 3, 4]));
    const userId = arrayBufferToBase64Url(new Uint8Array([9, 8, 7]));
    const credId = arrayBufferToBase64Url(new Uint8Array([5, 6]));

    const opts = toPublicKeyCreationOptions({
      rp: { name: "AcciSure", id: "localhost" },
      user: { id: userId, name: "user@example.com", displayName: "user@example.com" },
      challenge,
      pubKeyCredParams: [{ type: "public-key", alg: -7 }],
      excludeCredentials: [{ id: credId, type: "public-key", transports: ["internal"] }],
    });

    expect(new Uint8Array(opts.challenge as ArrayBuffer)).toEqual(
      new Uint8Array([1, 2, 3, 4])
    );
    expect(new Uint8Array(opts.user.id as ArrayBuffer)).toEqual(
      new Uint8Array([9, 8, 7])
    );
    expect(
      new Uint8Array(opts.excludeCredentials?.[0].id as ArrayBuffer)
    ).toEqual(new Uint8Array([5, 6]));
  });

  it("converts authentication options JSON into ArrayBuffer fields", () => {
    const challenge = arrayBufferToBase64Url(new Uint8Array([11, 22, 33]));
    const credId = arrayBufferToBase64Url(new Uint8Array([44, 55]));

    const opts = toPublicKeyRequestOptions({
      challenge,
      rpId: "localhost",
      allowCredentials: [{ id: credId, type: "public-key" }],
    });

    expect(new Uint8Array(opts.challenge as ArrayBuffer)).toEqual(
      new Uint8Array([11, 22, 33])
    );
    expect(
      new Uint8Array(opts.allowCredentials?.[0].id as ArrayBuffer)
    ).toEqual(new Uint8Array([44, 55]));
  });

  it("maps WebAuthn DOMException names to clear user messages", () => {
    expect(
      formatPasskeyError(new DOMException("aborted", "NotAllowedError"), "fail")
    ).toContain("cancelled");
    expect(
      formatPasskeyError(new DOMException("tls", "SecurityError"), "fail")
    ).toContain("HTTPS");
  });
});
