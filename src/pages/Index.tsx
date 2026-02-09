import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { Plus, Sparkles, Heart, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SetupScreen } from "@/components/SetupScreen";
import { AddMomentDialog } from "@/components/AddMomentDialog";
import { MomentCard } from "@/components/MomentCard";
import { WrappedView } from "@/components/WrappedView";
import { useMoments } from "@/hooks/useMoments";
import { useProfile } from "@/hooks/useProfile";

const Index = () => {
  const { profile, isSetup, saveProfile, resetProfile } = useProfile();
  const { moments, addMoment, deleteMoment } = useMoments();
  const [addOpen, setAddOpen] = useState(false);
  const [showWrapped, setShowWrapped] = useState(false);

  if (!isSetup) {
    return <SetupScreen onComplete={saveProfile} />;
  }

  return (
    <>
      <AnimatePresence>
        {showWrapped && (
          <WrappedView
            moments={moments}
            names={profile}
            onClose={() => setShowWrapped(false)}
          />
        )}
      </AnimatePresence>

      <div className="min-h-screen bg-background">
        {/* Header */}
        <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-sm">
          <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
            <div className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-rose" fill="currentColor" />
              <h1 className="font-display text-xl font-bold text-foreground">
                {profile.name} & {profile.partnerName}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowWrapped(true)}
                disabled={moments.length === 0}
              >
                <Sparkles className="mr-1 h-4 w-4" />
                Wrapped
              </Button>
              <Button variant="ghost" size="icon" onClick={resetProfile} title="Reset">
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="mx-auto max-w-3xl px-4 py-8">
          {moments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-blush">
                <Heart className="h-10 w-10 text-rose" />
              </div>
              <h2 className="mb-2 font-display text-2xl font-semibold text-foreground">
                No moments yet
              </h2>
              <p className="mb-6 max-w-sm text-muted-foreground">
                Start capturing the beautiful moments you share together. They'll be here waiting at the end of the year.
              </p>
              <Button onClick={() => setAddOpen(true)} size="lg">
                <Plus className="mr-2 h-5 w-5" />
                Add Your First Moment
              </Button>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {moments.map((moment, i) => (
                <MomentCard key={moment.id} moment={moment} index={i} onDelete={deleteMoment} />
              ))}
            </div>
          )}
        </main>

        {/* FAB */}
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
          onOpenChange={setAddOpen}
          onAdd={addMoment}
          userName={profile.name}
        />
      </div>
    </>
  );
};

export default Index;
