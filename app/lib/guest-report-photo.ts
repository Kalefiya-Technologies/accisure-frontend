export type GuestPhotoPayload = {
  imageBase64: string;
  imageMimeType: "image/jpeg" | "image/png";
};

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const value of bytes) binary += String.fromCharCode(value);
  return btoa(binary);
}

async function fileBytes(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

const MAX_EDGE_PX = 1600;
const RESIZE_THRESHOLD_BYTES = 1_500_000;

async function convertImageFileToJpeg(file: File): Promise<GuestPhotoPayload> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") {
    throw new Error("Take or choose a JPEG or PNG accident photo.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_EDGE_PX / Math.max(bitmap.width, bitmap.height, 1));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Take or choose a JPEG or PNG accident photo.");
    }
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.84)
    );
    if (!blob) {
      throw new Error("Take or choose a JPEG or PNG accident photo.");
    }
    return {
      imageBase64: bytesToBase64(new Uint8Array(await blob.arrayBuffer())),
      imageMimeType: "image/jpeg",
    };
  } finally {
    bitmap.close();
  }
}

export async function guestPhotoPayloadFromFile(
  file: File
): Promise<GuestPhotoPayload> {
  if (file.type === "image/jpeg" || file.type === "image/png") {
    if (
      file.size > RESIZE_THRESHOLD_BYTES &&
      typeof createImageBitmap === "function" &&
      typeof document !== "undefined"
    ) {
      try {
        return await convertImageFileToJpeg(file);
      } catch {
        // Fall back to raw bytes if canvas re-encoding is unavailable.
      }
    }
    return {
      imageBase64: bytesToBase64(await fileBytes(file)),
      imageMimeType: file.type,
    };
  }
  if (file.type.startsWith("image/")) {
    return convertImageFileToJpeg(file);
  }
  throw new Error("Take or choose a JPEG or PNG accident photo.");
}
