import { afterEach, describe, expect, it, vi } from "vitest";
import {
  nestRequestGuestOtp,
  nestSubmitContact,
  nestSubmitGuestAccident,
  nestVerifyGuestOtp,
  publicErrorMessage,
} from "./public-api";

describe("public-api", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("requests a guest OTP from Nest", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, delivered: false, previewCode: "123456" }),
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(nestRequestGuestOtp("+251911234567")).resolves.toEqual({
      ok: true,
      delivered: false,
      previewCode: "123456",
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/v1/public/guest-accidents/otp");
  });

  it("submits a guest accident with a verified token", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "g1",
        referenceNumber: "GST-2026-00001",
        phone: "+251911234567",
        location: "Bole Road",
        summary: "Two vehicles collided.",
        plateNumber: null,
        latitude: null,
        longitude: null,
        status: "SUBMITTED",
        createdAt: "2026-12-18T09:00:00.000Z",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      nestSubmitGuestAccident({
        guestToken: "token",
        location: "Bole Road",
        summary: "Two vehicles collided.",
        latitude: 9.01,
        longitude: 38.76,
        imageBase64: "abc123",
        imageMimeType: "image/jpeg",
      })
    ).resolves.toMatchObject({ referenceNumber: "GST-2026-00001" });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/v1/public/guest-accidents");
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toMatchObject({
      imageBase64: "abc123",
      imageMimeType: "image/jpeg",
    });
  });

  it("asks Nest to write the guest incident description from the photo", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        description: "Two cars collided and the front bumper is crushed.",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const { nestDescribeGuestAccidentPhoto } = await import("./public-api");
    await expect(
      nestDescribeGuestAccidentPhoto({
        guestToken: "token",
        imageBase64: "abc123",
        imageMimeType: "image/jpeg",
      })
    ).resolves.toEqual({
      description: "Two cars collided and the front bumper is crushed.",
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "/api/v1/public/guest-accidents/describe"
    );
  });

  it("surfaces Nest contact errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({
          code: "AUTH_VALIDATION",
          message: "Please enter a message of at least 10 characters.",
        }),
      })
    );
    await expect(
      nestSubmitContact({
        fullName: "Jordan",
        email: "jordan@example.com",
        topic: "Platform support",
        message: "short",
      })
    ).rejects.toMatchObject({
      status: 400,
      message: "Please enter a message of at least 10 characters.",
    });
  });

  it("verifies a guest OTP", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ guestToken: "jwt", phone: "+251911234567" }),
      })
    );
    await expect(nestVerifyGuestOtp("+251911234567", "123456")).resolves.toEqual({
      guestToken: "jwt",
      phone: "+251911234567",
    });
  });

  it("formats public errors for toasts", () => {
    expect(
      publicErrorMessage({ code: "X", message: "Nope", status: 400 }, "fallback")
    ).toBe("Nope");
  });
});
