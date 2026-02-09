import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, MapPin, Calendar, ChevronLeft, ChevronRight, X, Sparkles } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import type { Moment } from "@/types/moment";

interface WrappedViewProps {
  moments: Moment[];
  names: { name: string; partnerName: string };
  onClose: () => void;
}

export function WrappedView({ moments, names, onClose }: WrappedViewProps) {
  const [page, setPage] = useState(0);
  const year = new Date().getFullYear();

  const sorted = [...moments].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  const uniqueLocations = [...new Set(sorted.filter((m) => m.location).map((m) => m.location!))];
  const monthsMap: Record<string, number> = {};
  sorted.forEach((m) => {
    const month = format(new Date(m.date), "MMMM");
    monthsMap[month] = (monthsMap[month] || 0) + 1;
  });
  const topMonth = Object.entries(monthsMap).sort((a, b) => b[1] - a[1])[0];

  const slides = [
    // Intro
    () => (
      <div className="flex flex-col items-center justify-center text-center">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring" }}>
          <Sparkles className="mb-4 h-16 w-16 text-gold" />
        </motion.div>
        <h1 className="mb-2 font-display text-5xl font-bold text-foreground">{year}</h1>
        <p className="mb-1 font-display text-2xl text-rose">
          {names.name} & {names.partnerName}
        </p>
        <p className="text-muted-foreground">Your Year Wrapped</p>
      </div>
    ),
    // Stats
    () => (
      <div className="flex flex-col items-center justify-center text-center">
        <h2 className="mb-8 font-display text-3xl font-bold text-foreground">By the Numbers</h2>
        <div className="grid grid-cols-2 gap-6">
          <div className="rounded-2xl bg-blush p-6">
            <div className="font-display text-4xl font-bold text-rose">{sorted.length}</div>
            <div className="text-sm text-muted-foreground">Moments Captured</div>
          </div>
          <div className="rounded-2xl bg-secondary p-6">
            <div className="font-display text-4xl font-bold text-warm">{uniqueLocations.length}</div>
            <div className="text-sm text-muted-foreground">Places Visited</div>
          </div>
          <div className="rounded-2xl bg-secondary p-6">
            <div className="font-display text-4xl font-bold text-accent">{sorted.filter((m) => m.images.length > 0).length}</div>
            <div className="text-sm text-muted-foreground">With Photos</div>
          </div>
          <div className="rounded-2xl bg-blush p-6">
            <div className="font-display text-lg font-bold text-rose">{topMonth ? topMonth[0] : "—"}</div>
            <div className="text-sm text-muted-foreground">Busiest Month</div>
          </div>
        </div>
      </div>
    ),
    // Timeline highlights
    ...sorted.slice(0, 6).map((m) => () => (
      <div className="flex flex-col items-center justify-center text-center">
        {m.images[0] && (
          <div className="mb-4 h-48 w-full max-w-sm overflow-hidden rounded-2xl">
            <img src={m.images[0]} alt="" className="h-full w-full object-cover" />
          </div>
        )}
        <h3 className="mb-2 font-display text-2xl font-semibold text-foreground">{m.title}</h3>
        <div className="mb-2 flex items-center gap-3 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {format(new Date(m.date), "MMMM d")}
          </span>
          {m.location && (
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {m.location}
            </span>
          )}
        </div>
        {m.text && <p className="max-w-sm text-sm text-foreground/80">{m.text}</p>}
      </div>
    )),
    // Outro
    () => (
      <div className="flex flex-col items-center justify-center text-center">
        <Heart className="mb-4 h-16 w-16 text-rose" fill="currentColor" />
        <h2 className="mb-2 font-display text-3xl font-bold text-foreground">Here's to another year</h2>
        <p className="mb-6 text-muted-foreground">
          {names.name} & {names.partnerName} — {year}
        </p>
        <Button onClick={onClose} variant="outline">
          Back to Moments
        </Button>
      </div>
    ),
  ];

  const totalPages = slides.length;
  const next = () => setPage((p) => Math.min(p + 1, totalPages - 1));
  const prev = () => setPage((p) => Math.max(p - 1, 0));

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col bg-background"
    >
      {/* Close */}
      <button onClick={onClose} className="absolute right-4 top-4 z-50 rounded-full bg-muted p-2 text-foreground hover:bg-muted/80">
        <X className="h-5 w-5" />
      </button>

      {/* Content */}
      <div className="flex flex-1 items-center justify-center p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={page}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ duration: 0.3 }}
            className="w-full max-w-lg"
          >
            {slides[page]()}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Nav */}
      <div className="flex items-center justify-between p-6">
        <Button variant="ghost" onClick={prev} disabled={page === 0}>
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div className="flex gap-1.5">
          {slides.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all ${i === page ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30"}`}
            />
          ))}
        </div>
        <Button variant="ghost" onClick={next} disabled={page === totalPages - 1}>
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>
    </motion.div>
  );
}
