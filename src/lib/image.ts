const MAX_BYTES = 10 * 1024 * 1024;

export class ImageError extends Error {}

/**
 * Shrinks big phone photos (max 1600px, JPEG) so uploads are fast and under server limits.
 * If the browser can't decode the file (e.g. HEIC on desktop), it is sent as-is when small enough.
 */
export async function prepareImage(file: File, maxDim = 1600): Promise<File> {
  if (!file.type.startsWith("image/")) throw new ImageError("Choose an image file (JPG, PNG or WebP).");
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob) throw new Error("encode failed");
    return new File([blob], `${file.name.replace(/\.\w+$/, "") || "meal"}.jpg`, { type: "image/jpeg" });
  } catch {
    if (file.size > MAX_BYTES) throw new ImageError("That image is too large or in a format we can't read. Try a JPG or PNG under 10 MB.");
    return file;
  }
}
