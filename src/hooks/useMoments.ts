import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface MomentWithImages {
  id: string;
  title: string;
  moment_date: string;
  content: string;
  location: string | null;
  created_by: string;
  couple_id: string;
  created_at: string;
  images: string[]; // storage URLs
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

    if (!momentsData) {
      setMoments([]);
      setLoading(false);
      return;
    }

    // Fetch images for each moment
    const { data: imagesData } = await supabase
      .from("moment_images")
      .select("*")
      .in("moment_id", momentsData.map((m: any) => m.id));

    const imagesByMoment: Record<string, string[]> = {};
    if (imagesData) {
      for (const img of imagesData as any[]) {
        const { data: urlData } = supabase.storage
          .from("moment-photos")
          .getPublicUrl(img.storage_path);
        if (!imagesByMoment[img.moment_id]) imagesByMoment[img.moment_id] = [];
        // Use signed URL for private bucket
        const { data: signedData } = await supabase.storage
          .from("moment-photos")
          .createSignedUrl(img.storage_path, 3600);
        imagesByMoment[img.moment_id].push(signedData?.signedUrl || urlData.publicUrl);
      }
    }

    setMoments(
      momentsData.map((m: any) => ({
        id: m.id,
        title: m.title,
        moment_date: m.moment_date,
        content: m.content || "",
        location: m.location,
        created_by: m.created_by,
        couple_id: m.couple_id,
        created_at: m.created_at,
        images: imagesByMoment[m.id] || [],
        createdByName: m.creator?.display_name || "Unknown",
      }))
    );
    setLoading(false);
  }, [profile?.couple_id]);

  useEffect(() => {
    fetchMoments();
  }, [fetchMoments]);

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

      // Upload images
      for (const file of input.imageFiles) {
        const path = `${profile.couple_id}/${(moment as any).id}/${crypto.randomUUID()}.${file.name.split(".").pop()}`;
        const { error: uploadErr } = await supabase.storage
          .from("moment-photos")
          .upload(path, file);
        if (!uploadErr) {
          await supabase.from("moment_images").insert({
            moment_id: (moment as any).id,
            storage_path: path,
          });
        }
      }

      await fetchMoments();
    },
    [profile, fetchMoments]
  );

  const updateMoment = useCallback(
    async (id: string, input: { title: string; date: string; text: string; location?: string; newImageFiles: File[]; removedImageUrls: string[] }) => {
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

      // Remove images that were deleted
      if (input.removedImageUrls.length > 0) {
        // Find storage paths for removed URLs
        const { data: allImages } = await supabase
          .from("moment_images")
          .select("id, storage_path")
          .eq("moment_id", id);

        if (allImages) {
          for (const img of allImages as any[]) {
            const { data: signedData } = await supabase.storage
              .from("moment-photos")
              .createSignedUrl(img.storage_path, 3600);
            if (signedData && input.removedImageUrls.includes(signedData.signedUrl)) {
              await supabase.storage.from("moment-photos").remove([img.storage_path]);
              await supabase.from("moment_images").delete().eq("id", img.id);
            }
          }
        }
      }

      // Upload new images
      for (const file of input.newImageFiles) {
        const path = `${profile.couple_id}/${id}/${crypto.randomUUID()}.${file.name.split(".").pop()}`;
        const { error: uploadErr } = await supabase.storage
          .from("moment-photos")
          .upload(path, file);
        if (!uploadErr) {
          await supabase.from("moment_images").insert({
            moment_id: id,
            storage_path: path,
          });
        }
      }

      await fetchMoments();
    },
    [profile, fetchMoments]
  );

  const deleteMoment = useCallback(
    async (id: string) => {
      // Delete images from storage first
      const { data: images } = await supabase
        .from("moment_images")
        .select("storage_path")
        .eq("moment_id", id);

      if (images && images.length > 0) {
        await supabase.storage
          .from("moment-photos")
          .remove((images as any[]).map((i) => i.storage_path));
      }

      await supabase.from("moments").delete().eq("id", id);
      await fetchMoments();
    },
    [fetchMoments]
  );

  return { moments, loading, addMoment, updateMoment, deleteMoment, refetch: fetchMoments };
}
