import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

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

    // Get user's profile and couple_id
    const { data: profile } = await adminClient
      .from("profiles")
      .select("couple_id")
      .eq("id", user.id)
      .single();

    const coupleId = profile?.couple_id;

    if (coupleId) {
      // Delete user's moments and their images from storage
      const { data: userMoments } = await adminClient
        .from("moments")
        .select("id")
        .eq("created_by", user.id);

      if (userMoments && userMoments.length > 0) {
        const momentIds = userMoments.map((m: any) => m.id);
        const { data: images } = await adminClient
          .from("moment_images")
          .select("storage_path")
          .in("moment_id", momentIds);

        if (images && images.length > 0) {
          await adminClient.storage
            .from("moment-photos")
            .remove(images.map((i: any) => i.storage_path));
        }

        await adminClient.from("moments").delete().in("id", momentIds);
      }

      // Clean up invites sent by this user
      await adminClient.from("couple_invites").delete().eq("inviter_id", user.id);

      // Unlink partner from the couple
      await adminClient
        .from("profiles")
        .update({ couple_id: null })
        .eq("couple_id", coupleId)
        .neq("id", user.id);

      // Delete the couple record (after unlinking everyone)
      await adminClient.from("profiles").update({ couple_id: null }).eq("id", user.id);
      await adminClient.from("couples").delete().eq("id", coupleId);
    }

    // Delete profile
    await adminClient.from("profiles").delete().eq("id", user.id);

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
