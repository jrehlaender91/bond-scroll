import { useState, useEffect, useMemo } from "react";
import { AnimatePresence } from "framer-motion";
import { Plus, Sparkles, Heart, LogOut, Loader2, UserPen, ChevronDown, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AddMomentDialog } from "@/components/AddMomentDialog";
import { MomentCard } from "@/components/MomentCard";
import { WrappedView } from "@/components/WrappedView";
import { PartnerLink } from "@/components/PartnerLink";
import { EditProfileDialog } from "@/components/EditProfileDialog";
import { OnThisDay } from "@/components/OnThisDay";
import { parseLocalDate } from "@/lib/dates";
import { useToday } from "@/hooks/useToday";
import { useMoments, type MomentWithImages } from "@/hooks/useMoments";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

const Index = () => {
  const { user, profile, loading: authLoading, profileStatus, refreshProfile, signOut } = useAuth();
  const { moments, loading: momentsLoading, addMoment, updateMoment, deleteMoment } = useMoments();
  const [addOpen, setAddOpen] = useState(false);
  const [showWrapped, setShowWrapped] = useState(false);
  const [partnerName, setPartnerName] = useState<string>("");
  const [editingMoment, setEditingMoment] = useState<MomentWithImages | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const today = useToday();
  const currentYear = Number(today.slice(0, 4));
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  // New Year while the app was open: move along to the new year, unless an older one was picked on purpose.
  const [shownYear, setShownYear] = useState(currentYear);
  if (shownYear !== currentYear) {
    setShownYear(currentYear);
    if (selectedYear === shownYear) setSelectedYear(currentYear);
  }
  const [query, setQuery] = useState("");
  const [scrollTarget, setScrollTarget] = useState<string | null>(null);

  // Home-screen shortcut: /new (or /?new=1) opens the "New Moment" form right away.
  useEffect(() => {
    if (window.location.pathname === "/new") {
      setAddOpen(true);
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") !== "1") return;
    setAddOpen(true);
    params.delete("new");
    const rest = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : ""));
  }, []);

  // Derive available years from moments
  const availableYears = useMemo(() => {
    const years = new Set(moments.map((m) => parseLocalDate(m.moment_date).getFullYear()));
    years.add(currentYear); // always include current year
    return Array.from(years).sort((a, b) => b - a);
  }, [moments, currentYear]);

  // Filter moments by selected year
  const yearMoments = useMemo(
    () => moments.filter((m) => parseLocalDate(m.moment_date).getFullYear() === selectedYear),
    [moments, selectedYear]
  );

  // A search looks across every year.
  const searchTerm = query.trim().toLowerCase();
  const filteredMoments = useMemo(() => {
    if (!searchTerm) return yearMoments;
    return moments.filter((m) =>
      [m.title, m.content, m.location ?? ""].some((field) => field.toLowerCase().includes(searchTerm))
    );
  }, [moments, yearMoments, searchTerm]);

  const openMoment = (moment: MomentWithImages) => {
    setQuery("");
    setSelectedYear(parseLocalDate(moment.moment_date).getFullYear());
    setScrollTarget(moment.id);
  };

  // Scroll once the target moment's card is on screen.
  useEffect(() => {
    if (!scrollTarget) return;
    const el = document.getElementById(`moment-${scrollTarget}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.classList.add("ring-2", "ring-rose");
    const timer = setTimeout(() => el.classList.remove("ring-2", "ring-rose"), 2000);
    setScrollTarget(null);
    return () => clearTimeout(timer);
  }, [scrollTarget, filteredMoments]);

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

  if (authLoading || (profileStatus === "loading" && !profile)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Couldn't read the profile (offline, or the session is still refreshing): never show the invite screen for that.
  if (profileStatus === "error" && !profile) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <p className="text-muted-foreground">Couldn't load your moments. Check your connection.</p>
        <Button onClick={() => refreshProfile()}>Try again</Button>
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
            moments={yearMoments}
            names={{ name: profile.display_name, partnerName }}
            year={selectedYear}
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
                disabled={yearMoments.length === 0}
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
            <>
              {!searchTerm && <OnThisDay moments={moments} onOpen={openMoment} />}

              <div className="relative mb-4">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search moments, places…"
                  className="bg-card pl-9 pr-9"
                  aria-label="Search moments"
                />
                {query && (
                  <button
                    onClick={() => setQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label="Clear search"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {searchTerm ? (
                <p className="mb-6 text-sm text-muted-foreground">
                  {filteredMoments.length} result{filteredMoments.length !== 1 ? "s" : ""} across all years
                </p>
              ) : availableYears.length > 1 && (
                <div className="mb-6 flex items-center gap-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="gap-1.5">
                        {selectedYear}
                        <ChevronDown className="h-3.5 w-3.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="bg-popover">
                      {availableYears.map((year) => (
                        <DropdownMenuItem
                          key={year}
                          onClick={() => setSelectedYear(year)}
                          className={year === selectedYear ? "font-semibold" : ""}
                        >
                          {year}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <span className="text-sm text-muted-foreground">
                    {filteredMoments.length} moment{filteredMoments.length !== 1 ? "s" : ""}
                  </span>
                </div>
              )}
              {filteredMoments.length === 0 ? (
                <p className="py-16 text-center text-muted-foreground">
                  {searchTerm ? `No moments match "${query.trim()}".` : `No moments in ${selectedYear} yet.`}
                </p>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2">
                  {filteredMoments.map((moment, i) => (
                    <MomentCard key={moment.id} moment={moment} index={i} onDelete={deleteMoment} onEdit={(m) => { setEditingMoment(m); setAddOpen(true); }} />
                  ))}
                </div>
              )}
            </>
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
