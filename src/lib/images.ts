// Shrinks photos before upload so the app loads fast on phones.
// Falls back to the original file if the browser can't decode it (e.g. HEIC on Chrome).
const MAX_SIDE = 2000;
const QUALITY = 0.85;
const THUMB_SIDE = 720;
const THUMB_QUALITY = 0.8;

type Source = { image: CanvasImageSource; width: number; height: number; done: () => void };

// iPhone Safari can refuse createImageBitmap on 48 MP camera photos (memory),
// while an <img> of the same file decodes fine: try one, then the other.
async function decode(file: File): Promise<Source | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { image: bitmap, width: bitmap.width, height: bitmap.height, done: () => bitmap.close() };
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      await img.decode();
      return { image: img, width: img.naturalWidth, height: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
    } catch {
      URL.revokeObjectURL(url);
      return null;
    }
  }
}

async function resize(file: File, maxSide: number, quality: number): Promise<Blob | null> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return null;
  const src = await decode(file);
  if (!src || !src.width || !src.height) return null;
  try {
    const scale = Math.min(1, maxSide / Math.max(src.width, src.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(src.width * scale);
    canvas.height = Math.round(src.height * scale);
    canvas.getContext("2d")!.drawImage(src.image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    canvas.width = canvas.height = 0; // free the canvas memory at once (Safari keeps it otherwise)
    return blob;
  } catch {
    return null;
  } finally {
    src.done();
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
