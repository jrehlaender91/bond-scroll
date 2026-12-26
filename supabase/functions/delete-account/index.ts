import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const BUCKET = "moment-photos";
const PAGE = 500;

type AdminClient = ReturnType<typeof createClient>;

/** Same rule as thumbPathOf in src/lib/images.ts: the small copy sits beside the photo. */
function thumbPathOf(path: string): string {
  const i = path.lastIndexOf("/");
  return path.slice(0, i + 1) + "thumb_" + path.slice(i + 1).replace(/\.[^.]+$/, "") + ".jpg";
}

/** Deletes the moments of a user or a couple: photos, their small copies, then the rows. */
async function deleteMoments(admin: AdminClient, column: "created_by" | "couple_id", value: string) {
  // Each pass deletes the moments it read, so the next pass always reads from the start.
  for (;;) {
    const { data: moments, error } = await admin
      .from("moments")
      .select("id, couple_id")
      .eq(column, value)
      .order("id")
      .limit(50);
    if (error) throw error;
    if (!moments?.length) return;

    const folders = new Map(moments.map((m) => [m.id as string, `${m.couple_id}/${m.id}/`]));
    const ids = [...folders.keys()];

    const paths: string[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data: images, error: imagesError } = await admin
        .from("moment_images")
        .select("moment_id, storage_path")
        .in("moment_id", ids)
        .order("id")
        .range(from, from + PAGE - 1);
      if (imagesError) throw imagesError;
      for (const img of images ?? []) {
        const path = img.storage_path as string;
        // This client skips access rules, so only touch files in the moment's own folder.
        if (path.startsWith(folders.get(img.moment_id as string)!)) paths.push(path, thumbPathOf(path));
      }
      if ((images?.length ?? 0) < PAGE) break;
    }

    // Photos go first: once the rows are gone, nothing says which files to delete.
    for (let i = 0; i < paths.length; i += PAGE) {
      const { error: removeError } = await admin.storage.from(BUCKET).remove(paths.slice(i, i + PAGE));
      if (removeError) throw removeError;
    }

    const { error: deleteError } = await admin.from("moments").delete().in("id", ids);
    if (deleteError) throw deleteError;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const anonClient = createClient(supabaseUrl, (Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY"))!, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await anonClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { data: profile, error: profileError } = await adminClient
      .from("profiles")
      .select("couple_id")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) throw profileError;

    // Also for someone who already left their couple: their photos must go too.
    await deleteMoments(adminClient, "created_by", user.id);

    const { error: invitesError } = await adminClient.from("couple_invites").delete().eq("inviter_id", user.id);
    if (invitesError) throw invitesError;

    const coupleId = profile?.couple_id;
    if (coupleId) {
      const { error: leaveError } = await adminClient.from("profiles").update({ couple_id: null }).eq("id", user.id);
      if (leaveError) throw leaveError;

      // A partner who stays keeps the couple and their own moments. Otherwise nobody can see it: delete it all.
      const { data: remaining, error: remainingError } = await adminClient
        .from("profiles")
        .select("id")
        .eq("couple_id", coupleId)
        .limit(1);
      if (remainingError) throw remainingError;
      if (!remaining?.length) {
        await deleteMoments(adminClient, "couple_id", coupleId);
        const { error: coupleError } = await adminClient.from("couples").delete().eq("id", coupleId);
        if (coupleError) throw coupleError;
      }
    }

    // Delete profile
    const { error: deleteProfileError } = await adminClient.from("profiles").delete().eq("id", user.id);
    if (deleteProfileError) throw deleteProfileError;

    // Delete auth user
    const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id);
    if (deleteError) throw deleteError;

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("Delete account error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
