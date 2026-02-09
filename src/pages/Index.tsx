import { useState, useEffect } from "react";
import { AnimatePresence } from "framer-motion";
import { Plus, Sparkles, Heart, LogOut, Loader2, UserPen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AddMomentDialog } from "@/components/AddMomentDialog";
import { MomentCard } from "@/components/MomentCard";
import { WrappedView } from "@/components/WrappedView";
import { PartnerLink } from "@/components/PartnerLink";
import { EditProfileDialog } from "@/components/EditProfileDialog";
import { useMoments, type MomentWithImages } from "@/hooks/useMoments";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

const Index = () => {
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const { moments, loading: momentsLoading, addMoment, updateMoment, deleteMoment } = useMoments();
  const [addOpen, setAddOpen] = useState(false);
  const [showWrapped, setShowWrapped] = useState(false);
  const [partnerName, setPartnerName] = useState<string>("");
  const [editingMoment, setEditingMoment] = useState<MomentWithImages | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);

  // Fetch partner's name
  useEffect(() => {
    if (!profile?.couple_id) return;
    const fetchPartner = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("couple_id", profile.couple_id!)
        .neq("id", user!.id)
        .maybeSingle();
      setPartnerName((data as any)?.display_name || "Partner");
    };
    fetchPartner();
  }, [profile?.couple_id, user]);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Not linked to a partner yet
  if (!profile?.couple_id) {
    return <PartnerLink />;
  }

  return (
    <>
      <AnimatePresence>
        {showWrapped && (
          <WrappedView
            moments={moments}
            names={{ name: profile.display_name, partnerName }}
            onClose={() => setShowWrapped(false)}
          />
        )}
      </AnimatePresence>

      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-sm">
          <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
            <div className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-rose" fill="currentColor" />
              <h1 className="font-display text-xl font-bold text-foreground">
                {profile.display_name} & {partnerName}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowWrapped(true)}
                disabled={moments.length === 0}
              >
                <Sparkles className="h-4 w-4 sm:mr-1" />
                <span className="hidden sm:inline">Wrapped</span>
              </Button>
              <Button variant="ghost" size="icon" onClick={() => setProfileOpen(true)} title="Edit profile">
                <UserPen className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={signOut} title="Sign out">
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
          {moments.length === 0 && (
            <div className="mx-auto max-w-3xl px-4 pb-4">
              <p className="text-sm text-muted-foreground">
                Your shared space to save and revisit the moments that matter most — dates, trips, little things, all of it.
              </p>
            </div>
          )}
        </header>

        <main className="mx-auto max-w-3xl px-4 py-8">
          {momentsLoading ? (
            <div className="flex justify-center py-24">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : moments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-blush">
                <Heart className="h-10 w-10 text-rose" />
              </div>
              <h2 className="mb-2 font-display text-2xl font-semibold text-foreground">
                {profile.display_name} & {partnerName}
              </h2>
              <p className="mb-2 max-w-sm text-muted-foreground">
                Your shared space to save and revisit the moments that matter most — dates, trips, little things, all of it.
              </p>
              <p className="mb-6 max-w-sm text-sm text-muted-foreground">
                Tap below to add your first memory together.
              </p>
              <Button onClick={() => setAddOpen(true)} size="lg">
                <Plus className="mr-2 h-5 w-5" />
                Add Your First Moment
              </Button>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {moments.map((moment, i) => (
                <MomentCard key={moment.id} moment={moment} index={i} onDelete={deleteMoment} onEdit={(m) => { setEditingMoment(m); setAddOpen(true); }} />
              ))}
            </div>
          )}
        </main>

        {moments.length > 0 && (
          <Button
            onClick={() => setAddOpen(true)}
            size="lg"
            className="fixed bottom-6 right-6 z-30 h-14 w-14 rounded-full shadow-lg"
          >
            <Plus className="h-6 w-6" />
          </Button>
        )}

        <AddMomentDialog
          open={addOpen}
          onOpenChange={(v) => { setAddOpen(v); if (!v) setEditingMoment(null); }}
          onAdd={addMoment}
          onEdit={updateMoment}
          editingMoment={editingMoment}
        />

        <EditProfileDialog open={profileOpen} onOpenChange={setProfileOpen} />
      </div>
    </>
  );
};

export default Index;
