import { supabase } from "@/integrations/supabase/client";
import { compressImage, makeThumbnail, thumbPathOf } from "@/lib/images";

// Older photos were stored at full camera size (up to 8 MB) and without a small copy.
// In the background, once: shrink each large photo to 2000px, and give every photo
// a small copy ("thumb_...") that lists and grids load instead of the full photo.
const BUCKET = "moment-photos";
const LARGE_BYTES = 1.5 * 1024 * 1024;
const DONE_KEY = "yearofus:photos-optimized:v2";

let running = false;

export async function optimizeLargePhotos(coupleId: string, momentIds: string[]): Promise<number> {
  if (running || localStorage.getItem(DONE_KEY) === coupleId) return 0;
  running = true;
  let changed = 0;
  let pending = 0;
  try {
    for (const momentId of momentIds) {
      const folder = `${coupleId}/${momentId}`;
      const { data: files } = await supabase.storage.from(BUCKET).list(folder, { limit: 100 });
      const names = new Set((files ?? []).map((f) => f.name));
      for (const f of files ?? []) {
        if (f.name.startsWith("thumb_")) continue;
        const path = `${folder}/${f.name}`;
        const large = Number(f.metadata?.size ?? 0) >= LARGE_BYTES;
        const hasThumb = names.has(thumbPathOf(path).split("/").pop()!);
        if (!large && hasThumb) continue;
        const ok = large ? await replacePhoto(path, folder) : await addThumb(path);
        if (ok) changed++;
        else pending++;
      }
    }
    // Stop checking only once all is done (a phone may fail on huge photos; a computer won't).
    if (pending === 0) localStorage.setItem(DONE_KEY, coupleId);
  } catch {
    // Try again next time the app opens.
  } finally {
    running = false;
  }
  return changed;
}

async function download(path: string): Promise<File | null> {
  const { data: blob } = await supabase.storage.from(BUCKET).download(path);
  return blob ? new File([blob], path.split("/").pop()!, { type: blob.type || "image/jpeg" }) : null;
}

async function uploadThumb(path: string, photo: File): Promise<boolean> {
  const thumb = await makeThumbnail(photo);
  if (!thumb) return false;
  const { error } = await supabase.storage.from(BUCKET).upload(thumbPathOf(path), thumb, { contentType: "image/jpeg", upsert: false });
  return !error || /exists/i.test(error.message);
}

async function addThumb(path: string): Promise<boolean> {
  const photo = await download(path);
  return photo ? uploadThumb(path, photo) : false;
}

async function replacePhoto(oldPath: string, folder: string): Promise<boolean> {
  const original = await download(oldPath);
  if (!original) return false;
  const small = await compressImage(original);
  if (small === original || small.size >= LARGE_BYTES) return false;

  const newPath = `${folder}/${crypto.randomUUID()}.jpg`;
  const { error: upErr } = await supabase.storage.from(BUCKET).upload(newPath, small, { contentType: "image/jpeg" });
  if (upErr) return false;

  const { data: rows, error } = await supabase
    .from("moment_images")
    .update({ storage_path: newPath })
    .eq("storage_path", oldPath)
    .select("id");
  if (error || !rows?.length) {
    await supabase.storage.from(BUCKET).remove([newPath]);
    return false;
  }
  await supabase.storage.from(BUCKET).remove([oldPath, thumbPathOf(oldPath)]);
  await uploadThumb(newPath, small);
  return true;
}
