// Browser-side photo helpers for admin uploads (service photos, website CMS). The server still checks and cleans every upload.
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

// Phone photos are often 10-20 MB: over the 5 MB limit, the browser re-encodes a smaller JPEG first (longest side 2560 px,
// then smaller steps until it fits). PNG keeps transparency (logos).
const SHRINK_STEPS = [[2560, 0.85], [2048, 0.8], [1600, 0.75]] as const;
export async function shrinkPhoto(file: Blob, type: "image/jpeg" | "image/png" = "image/jpeg"): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error("This photo could not be opened. Use a JPEG, PNG or WebP photo."); });
  try {
    for (const [edge, quality] of SHRINK_STEPS) {
      const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) break;
      if (type === "image/jpeg") {
        ctx.fillStyle = "#000"; // JPEG has no transparency
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
      if (blob && blob.size <= MAX_PHOTO_BYTES) return blob;
    }
  } finally {
    bitmap.close();
  }
  throw new Error("This photo could not be made small enough. Try another photo.");
}

export const readBase64 = (file: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ""));
  reader.onerror = () => reject(new Error("The photo could not be read. Try another file."));
  reader.readAsDataURL(file);
});
