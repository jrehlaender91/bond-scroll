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

    // Verify the user from the auth header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const anonClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!, {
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

    // Delete user's moment images from storage
    const { data: profile } = await adminClient
      .from("profiles")
      .select("couple_id")
      .eq("id", user.id)
      .single();

    if (profile?.couple_id) {
      // Delete user's moments and their images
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

        // moment_images will cascade-delete with moments
        await adminClient.from("moments").delete().in("id", momentIds);
      }

      // Clean up invites
      await adminClient.from("couple_invites").delete().eq("inviter_id", user.id);
    }

    // Delete profile (will be cascade-deleted by auth.users delete, but explicit for clarity)
    await adminClient.from("profiles").delete().eq("id", user.id);

    // Delete the auth user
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
