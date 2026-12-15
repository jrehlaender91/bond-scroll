// Temporary page: copies a couple's moments and photos from the old Lovable Cloud
// backend into this Supabase project. Runs entirely in the browser. Remove after use.
import { useState } from "react";
import { Link } from "react-router-dom";
import { createClient } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

const OLD_URL = "https://gfprblpzperkxlkzxckl.supabase.co";
const OLD_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdmcHJibHB6cGVya3hsa3p4Y2tsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA2NTA5NDYsImV4cCI6MjA4NjIyNjk0Nn0.EUEmDbadawnEFerxUvaXlLA9g0Jf4OtHsQRbRsN6XcE";
const BUCKET = "moment-photos";

export default function Import() {
  const { profile } = useAuth();
  const [email, setEmail] = useState(profile?.email ?? "");
  const [password, setPassword] = useState("");
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState<string[]>([]);

  const say = (line: string) => setLog((l) => [...l, line]);

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.couple_id) return;
    setRunning(true);
    setLog([]);
    try {
      const old = createClient(OLD_URL, OLD_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, storageKey: "old-lovable-auth" },
      });
      const { data: auth, error: authErr } = await old.auth.signInWithPassword({ email, password });
      if (authErr || !auth.user) throw new Error(`No pude entrar a la cuenta vieja: ${authErr?.message}`);
      say("✓ Sesión iniciada en la app vieja");

      const { data: oldProfile } = await old.from("profiles").select("couple_id").eq("id", auth.user.id).single();
      if (!oldProfile?.couple_id) throw new Error("La cuenta vieja no está vinculada a una pareja.");

      const { data: oldPeople } = await old.from("profiles").select("id, email").eq("couple_id", oldProfile.couple_id);
      const { data: newPeople } = await supabase.from("profiles").select("id, email").eq("couple_id", profile.couple_id);
      const byEmail = new Map((newPeople ?? []).map((p) => [p.email?.toLowerCase(), p.id]));
      const authorMap = new Map(
        (oldPeople ?? []).map((p) => [p.id, byEmail.get(p.email?.toLowerCase()) ?? profile.id]),
      );

      const { data: oldMoments, error: mErr } = await old
        .from("moments")
        .select("*")
        .eq("couple_id", oldProfile.couple_id)
        .order("moment_date");
      if (mErr) throw mErr;
      say(`Encontré ${oldMoments?.length ?? 0} moments`);

      const { data: existing } = await supabase.from("moments").select("title, moment_date").eq("couple_id", profile.couple_id);
      const seen = new Set((existing ?? []).map((m) => `${m.title}|${m.moment_date}`));

      let moments = 0;
      let photos = 0;
      for (const m of oldMoments ?? []) {
        if (seen.has(`${m.title}|${m.moment_date}`)) {
          say(`– "${m.title}" ya existe, lo salto`);
          continue;
        }
        const { data: created, error: insErr } = await supabase
          .from("moments")
          .insert({
            couple_id: profile.couple_id,
            title: m.title,
            moment_date: m.moment_date,
            content: m.content,
            location: m.location,
            created_by: authorMap.get(m.created_by) ?? profile.id,
            created_at: m.created_at,
          })
          .select("id")
          .single();
        if (insErr || !created) {
          say(`✗ "${m.title}": ${insErr?.message}`);
          continue;
        }
        moments++;

        const { data: images } = await old.from("moment_images").select("storage_path").eq("moment_id", m.id);
        for (const img of images ?? []) {
          const { data: blob, error: dlErr } = await old.storage.from(BUCKET).download(img.storage_path);
          if (dlErr || !blob) {
            say(`  ✗ foto de "${m.title}": ${dlErr?.message}`);
            continue;
          }
          const ext = img.storage_path.split(".").pop();
          const path = `${profile.couple_id}/${created.id}/${crypto.randomUUID()}.${ext}`;
          const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: blob.type });
          if (upErr) {
            say(`  ✗ foto de "${m.title}": ${upErr.message}`);
            continue;
          }
          await supabase.from("moment_images").insert({ moment_id: created.id, storage_path: path });
          photos++;
        }
        say(`✓ "${m.title}" (${images?.length ?? 0} fotos)`);
      }

      await old.auth.signOut();
      say(`Listo: ${moments} moments y ${photos} fotos copiados.`);
    } catch (err: any) {
      say(`✗ ${err.message}`);
    } finally {
      setPassword("");
      setRunning(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-4">
      <div>
        <h1 className="mb-2 font-display text-3xl font-bold text-foreground">Importar desde Lovable</h1>
        <p className="text-muted-foreground">
          Copia tus moments y fotos de la app vieja a esta. Entra con tu correo y contraseña de la app vieja.
        </p>
      </div>

      {!profile?.couple_id ? (
        <p className="text-muted-foreground">
          Primero vincúlate con tu pareja en esta app, y después vuelve a esta página.{" "}
          <Link to="/" className="text-rose underline">Ir a la app</Link>
        </p>
      ) : (
        <form onSubmit={run} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="old-email">Correo (app vieja)</Label>
            <Input id="old-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="old-password">Contraseña (app vieja)</Label>
            <Input id="old-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <Button type="submit" className="w-full" disabled={running}>
            {running ? "Copiando…" : "Importar"}
          </Button>
        </form>
      )}

      {log.length > 0 && (
        <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 text-sm">{log.join("\n")}</pre>
      )}
      <Link to="/" className="text-center text-sm text-muted-foreground underline">Volver a la app</Link>
    </div>
  );
}
