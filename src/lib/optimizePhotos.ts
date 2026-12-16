import { supabase } from "@/integrations/supabase/client";
import { compressImage } from "@/lib/images";

// Photos uploaded before compression existed can be 5–9 MB (full camera resolution).
// iPhone Safari runs out of image memory drawing several of them, and shows "?" in their place.
// This replaces each such photo, once, with a 2000px copy, quietly in the background.
const BUCKET = "moment-photos";
const LARGE_BYTES = 1.5 * 1024 * 1024;
const DONE_KEY = "yearofus:photos-optimized:v1";

let running = false;

export async function optimizeLargePhotos(coupleId: string, momentIds: string[]): Promise<number> {
  if (running || localStorage.getItem(DONE_KEY) === coupleId) return 0;
  running = true;
  let replaced = 0;
  let pending = 0;
  try {
    for (const momentId of momentIds) {
      const folder = `${coupleId}/${momentId}`;
      const { data: files } = await supabase.storage.from(BUCKET).list(folder, { limit: 100 });
      for (const f of files ?? []) {
        const size = Number(f.metadata?.size ?? 0);
        if (size < LARGE_BYTES) continue;
        const oldPath = `${folder}/${f.name}`;
        if (await replacePhoto(oldPath, folder)) replaced++;
        else pending++;
      }
    }
    // Only stop checking once every large photo is done (a phone may fail on huge ones; a computer won't).
    if (pending === 0) localStorage.setItem(DONE_KEY, coupleId);
  } catch {
    // Try again next time the app opens.
  } finally {
    running = false;
  }
  return replaced;
}

async function replacePhoto(oldPath: string, folder: string): Promise<boolean> {
  const { data: blob } = await supabase.storage.from(BUCKET).download(oldPath);
  if (!blob) return false;
  const original = new File([blob], oldPath.split("/").pop()!, { type: blob.type || "image/jpeg" });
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
  await supabase.storage.from(BUCKET).remove([oldPath]);
  return true;
}
