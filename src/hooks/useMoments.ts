import { useState, useCallback, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { compressImage, makeThumbnail, thumbPathOf } from "@/lib/images";
import { optimizeLargePhotos } from "@/lib/optimizePhotos";

const BUCKET = "moment-photos";
const SIGNED_URL_SECONDS = 60 * 60;

export const MAX_PHOTOS_PER_MOMENT = 10;

export interface MomentWithImages {
  id: string;
  title: string;
  moment_date: string;
  content: string;
  location: string | null;
  created_by: string;
  couple_id: string;
  created_at: string;
  images: string[]; // signed URLs, same order as imagePaths
  thumbs: string[]; // small copies for lists (the full photo where none exists yet)
  imagePaths: string[]; // storage paths, used to delete photos
  createdByName?: string;
}

export function useMoments() {
  const { profile } = useAuth();
  const [moments, setMoments] = useState<MomentWithImages[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMoments = useCallback(async () => {
    if (!profile?.couple_id) {
      setMoments([]);
      setLoading(false);
      return;
    }

    const { data: momentsData } = await supabase
      .from("moments")
      .select("*, creator:profiles!moments_created_by_fkey(display_name)")
      .eq("couple_id", profile.couple_id)
      .order("moment_date", { ascending: false });

    // A failed read (offline, waking up) keeps what is on screen instead of emptying it.
    if (!momentsData) {
      setLoading(false);
      return;
    }

    const { data: imagesData } = await supabase
      .from("moment_images")
      .select("moment_id, storage_path, created_at")
      .in("moment_id", momentsData.map((m) => m.id))
      .order("created_at");

    // One request for every photo's signed URL instead of one request per photo.
    const paths = (imagesData ?? []).map((img) => img.storage_path);
    const urlByPath = new Map<string, string>();
    if (paths.length > 0) {
      // Full photos and their small copies in 2 requests; a missing small copy falls back to the full photo.
      const [{ data: full }, { data: small }] = await Promise.all([
        supabase.storage.from(BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS),
        supabase.storage.from(BUCKET).createSignedUrls(paths.map(thumbPathOf), SIGNED_URL_SECONDS),
      ]);
      for (const s of [...(full ?? []), ...(small ?? [])]) {
        if (s.path && s.signedUrl) urlByPath.set(s.path, s.signedUrl);
      }
    }

    const imagesByMoment: Record<string, { paths: string[]; urls: string[]; thumbs: string[] }> = {};
    for (const img of imagesData ?? []) {
      const url = urlByPath.get(img.storage_path);
      if (!url) continue;
      const entry = (imagesByMoment[img.moment_id] ??= { paths: [], urls: [], thumbs: [] });
      entry.paths.push(img.storage_path);
      entry.urls.push(url);
      entry.thumbs.push(urlByPath.get(thumbPathOf(img.storage_path)) ?? url);
    }

    setMoments(
      momentsData.map((m) => ({
        id: m.id,
        title: m.title,
        moment_date: m.moment_date,
        content: m.content || "",
        location: m.location,
        created_by: m.created_by,
        couple_id: m.couple_id,
        created_at: m.created_at,
        images: imagesByMoment[m.id]?.urls ?? [],
        thumbs: imagesByMoment[m.id]?.thumbs ?? [],
        imagePaths: imagesByMoment[m.id]?.paths ?? [],
        createdByName: (m.creator as { display_name: string } | null)?.display_name || "Unknown",
      }))
    );
    setLoading(false);

    // Shrink old full-size photos in the background, then show the lighter copies.
    const coupleId = profile.couple_id;
    optimizeLargePhotos(coupleId, momentsData.map((m) => m.id)).then((n) => {
      if (n > 0) fetchMomentsRef.current?.();
    });
  }, [profile?.couple_id]);
  const fetchMomentsRef = useRef<() => void>();
  fetchMomentsRef.current = fetchMoments;

  useEffect(() => {
    fetchMoments();
  }, [fetchMoments]);

  // An installed app on iPhone stays open in the background for days. When it comes back,
  // load again: new moments from the partner, and fresh photo links (they expire after an hour).
  useEffect(() => {
    let last = Date.now();
    const onVisible = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 30_000) return;
      last = Date.now();
      fetchMoments();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") { last = Date.now(); fetchMoments(); }
    }, 45 * 60 * 1000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onVisible);
      window.clearInterval(timer);
    };
  }, [fetchMoments]);

  const uploadImages = useCallback(
    async (momentId: string, files: File[]) => {
      if (!profile?.couple_id) return;
      await Promise.all(
        files.map(async (original) => {
          const file = await compressImage(original);
          const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
          const path = `${profile.couple_id}/${momentId}/${crypto.randomUUID()}.${ext}`;
          const thumb = await makeThumbnail(file);
          const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type });
          if (!error && thumb) {
            await supabase.storage.from(BUCKET).upload(thumbPathOf(path), thumb, { contentType: "image/jpeg" });
          }
          if (!error) {
            await supabase.from("moment_images").insert({ moment_id: momentId, storage_path: path });
          }
        })
      );
    },
    [profile?.couple_id]
  );

  const addMoment = useCallback(
    async (input: { title: string; date: string; text: string; location?: string; imageFiles: File[] }) => {
      if (!profile?.couple_id) return;

      const { data: moment, error } = await supabase
        .from("moments")
        .insert({
          couple_id: profile.couple_id,
          title: input.title,
          moment_date: input.date,
          content: input.text,
          location: input.location || null,
          created_by: profile.id,
        })
        .select()
        .single();

      if (error || !moment) throw error;

      await uploadImages(moment.id, input.imageFiles);
      await fetchMoments();
    },
    [profile, fetchMoments, uploadImages]
  );

  const updateMoment = useCallback(
    async (
      id: string,
      input: { title: string; date: string; text: string; location?: string; newImageFiles: File[]; removedImagePaths: string[] }
    ) => {
      if (!profile?.couple_id) return;

      const { error } = await supabase
        .from("moments")
        .update({
          title: input.title,
          moment_date: input.date,
          content: input.text,
          location: input.location || null,
        })
        .eq("id", id);

      if (error) throw error;

      if (input.removedImagePaths.length > 0) {
        await supabase.storage.from(BUCKET).remove([...input.removedImagePaths, ...input.removedImagePaths.map(thumbPathOf)]);
        await supabase.from("moment_images").delete().eq("moment_id", id).in("storage_path", input.removedImagePaths);
      }

      await uploadImages(id, input.newImageFiles);
      await fetchMoments();
    },
    [profile, fetchMoments, uploadImages]
  );

  const deleteMoment = useCallback(
    async (id: string) => {
      const { data: images } = await supabase.from("moment_images").select("storage_path").eq("moment_id", id);

      if (images && images.length > 0) {
        await supabase.storage.from(BUCKET).remove(images.flatMap((i) => [i.storage_path, thumbPathOf(i.storage_path)]));
      }

      await supabase.from("moments").delete().eq("id", id);
      await fetchMoments();
    },
    [fetchMoments]
  );

  return { moments, loading, addMoment, updateMoment, deleteMoment, refetch: fetchMoments };
}
