// Shrinks photos before upload so the app loads fast on phones.
// Falls back to the original file if the browser can't decode it (e.g. HEIC on Chrome).
const MAX_SIDE = 2000;
const QUALITY = 0.85;
const THUMB_SIDE = 720;
const THUMB_QUALITY = 0.8;

async function resize(file: File, maxSide: number, quality: number): Promise<Blob | null> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return null;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  } catch {
    return null;
  }
}

export async function compressImage(file: File): Promise<File> {
  const blob = await resize(file, MAX_SIDE, QUALITY);
  if (!blob || blob.size >= file.size) return file;
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}

/** A small copy for lists and grids (about 80 KB). Null if the browser can't read the photo. */
export async function makeThumbnail(file: File): Promise<Blob | null> {
  return resize(file, THUMB_SIDE, THUMB_QUALITY);
}

/** Where a photo's small copy lives: beside it, with a "thumb_" prefix. */
export function thumbPathOf(path: string): string {
  const i = path.lastIndexOf("/");
  return path.slice(0, i + 1) + "thumb_" + path.slice(i + 1).replace(/\.[^.]+$/, "") + ".jpg";
}
