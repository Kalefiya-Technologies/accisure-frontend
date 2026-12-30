import { describe, expect, it } from "vitest";
import { guestPhotoPayloadFromFile } from "./guest-report-photo";

describe("guestPhotoPayloadFromFile", () => {
  it("reads a JPEG accident photo as base64", async () => {
    const bytes = Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]);
    const file = new File([bytes], "scene.jpg", { type: "image/jpeg" });
    await expect(guestPhotoPayloadFromFile(file)).resolves.toEqual({
      imageBase64: Buffer.from(bytes).toString("base64"),
      imageMimeType: "image/jpeg",
    });
  });

  it("rejects a non-image file", async () => {
    const file = new File(["hello"], "notes.txt", { type: "text/plain" });
    await expect(guestPhotoPayloadFromFile(file)).rejects.toThrow(
      "Take or choose a JPEG or PNG accident photo."
    );
  });
});
