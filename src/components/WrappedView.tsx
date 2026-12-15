import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence, type PanInfo } from "framer-motion";
import { Heart, MapPin, Calendar, ChevronLeft, ChevronRight, X, Sparkles, Share2, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import type { MomentWithImages } from "@/hooks/useMoments";
import { parseLocalDate } from "@/lib/dates";
import { shareYearCard } from "@/lib/shareCard";

interface WrappedViewProps {
  moments: MomentWithImages[];
  names: { name: string; partnerName: string };
  year: number;
  onClose: () => void;
}

const COLLAGE_SIZE = 9;
const TOP_PLACES = 8;
const SWIPE_DISTANCE = 60;

// The moment that best represents a month: most photos, then the longest story.
function pickHighlight(moments: MomentWithImages[]) {
  return [...moments].sort((a, b) => b.images.length - a.images.length || b.content.length - a.content.length)[0];
}

// Spread the collage across the year: one photo per moment first, then extra photos.
function pickCollage(moments: MomentWithImages[]) {
  const firsts = moments.filter((m) => m.images.length > 0).map((m) => m.images[0]);
  const rest = moments.flatMap((m) => m.images.slice(1));
  const pool = firsts.length >= COLLAGE_SIZE ? firsts : [...firsts, ...rest];
  if (pool.length <= COLLAGE_SIZE) return pool;
  const step = pool.length / COLLAGE_SIZE;
  return Array.from({ length: COLLAGE_SIZE }, (_, i) => pool[Math.floor(i * step)]);
}

export function WrappedView({ moments, names, year, onClose }: WrappedViewProps) {
  const [page, setPage] = useState(0);
  const [sharing, setSharing] = useState(false);
  const { toast } = useToast();
  const coupleNames = `${names.name} & ${names.partnerName}`;

  const data = useMemo(() => {
    const sorted = [...moments].sort((a, b) => a.moment_date.localeCompare(b.moment_date));

    const placeCounts = new Map<string, number>();
    for (const m of sorted) {
      const place = m.location?.trim();
      if (place) placeCounts.set(place, (placeCounts.get(place) ?? 0) + 1);
    }
    const places = [...placeCounts.entries()].sort((a, b) => b[1] - a[1]);

    const byMonth = new Map<number, MomentWithImages[]>();
    for (const m of sorted) {
      const month = parseLocalDate(m.moment_date).getMonth();
      byMonth.set(month, [...(byMonth.get(month) ?? []), m]);
    }
    const months = [...byMonth.entries()].map(([month, list]) => ({
      label: format(new Date(year, month, 1), "MMMM"),
      count: list.length,
      highlight: pickHighlight(list),
    }));
    const busiest = [...months].sort((a, b) => b.count - a.count)[0];

    return {
      sorted,
      places,
      months,
      busiest,
      photoCount: sorted.reduce((n, m) => n + m.images.length, 0),
      collage: pickCollage(sorted),
    };
  }, [moments, year]);

  const handleShare = async () => {
    setSharing(true);
    try {
      const result = await shareYearCard({
        year,
        names: coupleNames,
        stats: [
          { label: "moments", value: String(data.sorted.length) },
          { label: "photos", value: String(data.photoCount) },
          { label: "places", value: String(data.places.length) },
        ],
        photoUrls: data.collage,
      });
      if (result === "downloaded") toast({ title: "Image saved", description: "Your Wrapped card was downloaded." });
    } catch (err) {
      toast({ title: "Couldn't create the image", description: (err as Error).message, variant: "destructive" });
    } finally {
      setSharing(false);
    }
  };

  const slides: (() => JSX.Element)[] = [
    () => (
      <div className="flex flex-col items-center justify-center text-center">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring" }}>
          <Sparkles className="mb-4 h-16 w-16 text-gold" />
        </motion.div>
        <h1 className="mb-2 font-display text-5xl font-bold text-foreground">{year}</h1>
        <p className="mb-1 font-display text-2xl text-rose">{coupleNames}</p>
        <p className="text-muted-foreground">Your Year Wrapped</p>
      </div>
    ),
    () => (
      <div className="flex flex-col items-center justify-center text-center">
        <h2 className="mb-8 font-display text-3xl font-bold text-foreground">By the Numbers</h2>
        <div className="grid grid-cols-2 gap-6">
          <div className="rounded-2xl bg-blush p-6">
            <div className="font-display text-4xl font-bold text-rose">{data.sorted.length}</div>
            <div className="text-sm text-muted-foreground">Moments Captured</div>
          </div>
          <div className="rounded-2xl bg-secondary p-6">
            <div className="font-display text-4xl font-bold text-warm">{data.places.length}</div>
            <div className="text-sm text-muted-foreground">Places Visited</div>
          </div>
          <div className="rounded-2xl bg-secondary p-6">
            <div className="font-display text-4xl font-bold text-accent">{data.photoCount}</div>
            <div className="text-sm text-muted-foreground">Photos</div>
          </div>
          <div className="rounded-2xl bg-blush p-6">
            <div className="font-display text-lg font-bold text-rose">{data.busiest?.label ?? "—"}</div>
            <div className="text-sm text-muted-foreground">Busiest Month</div>
          </div>
        </div>
      </div>
    ),
    ...data.months.map(({ label, count, highlight: m }) => () => (
      <div className="flex flex-col items-center justify-center text-center">
        <p className="mb-4 font-display text-sm uppercase tracking-[0.3em] text-rose">{label}</p>
        {m.images[0] && (
          <img
            src={m.images[0]}
            alt=""
            draggable={false}
            className="mb-4 max-h-[50vh] w-auto max-w-full rounded-2xl object-contain shadow-sm"
          />
        )}
        <h3 className="mb-2 font-display text-2xl font-semibold text-foreground">{m.title}</h3>
        <div className="mb-2 flex flex-wrap items-center justify-center gap-3 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {format(parseLocalDate(m.moment_date), "MMMM d")}
          </span>
          {m.location && (
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {m.location}
            </span>
          )}
        </div>
        {m.content && <p className="line-clamp-4 max-w-sm text-sm text-foreground/80">{m.content}</p>}
        {count > 1 && (
          <p className="mt-3 text-xs text-muted-foreground">
            + {count - 1} more moment{count > 2 ? "s" : ""} in {label}
          </p>
        )}
      </div>
    )),
    ...(data.collage.length >= 3
      ? [
          () => (
            <div className="flex flex-col items-center justify-center text-center">
              <h2 className="mb-6 font-display text-3xl font-bold text-foreground">The Year in Photos</h2>
              <div className="grid w-full max-w-sm grid-cols-3 gap-1.5">
                {data.collage.map((url, i) => (
                  <motion.div
                    key={`${i}-${url}`}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: i * 0.06 }}
                    className="aspect-square overflow-hidden rounded-lg"
                  >
                    <img src={url} alt="" className="h-full w-full object-cover" />
                  </motion.div>
                ))}
              </div>
            </div>
          ),
        ]
      : []),
    ...(data.places.length > 0
      ? [
          () => (
            <div className="flex flex-col items-center justify-center text-center">
              <MapPin className="mb-3 h-10 w-10 text-warm" />
              <h2 className="mb-6 font-display text-3xl font-bold text-foreground">Where We Went</h2>
              <ul className="w-full max-w-xs space-y-2 text-left">
                {data.places.slice(0, TOP_PLACES).map(([place, n], i) => (
                  <motion.li
                    key={place}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.06 }}
                    className="flex items-center justify-between rounded-xl bg-secondary px-4 py-2"
                  >
                    <span className="truncate text-foreground">{place}</span>
                    <span className="ml-3 shrink-0 text-sm text-muted-foreground">×{n}</span>
                  </motion.li>
                ))}
              </ul>
              {data.places.length > TOP_PLACES && (
                <p className="mt-3 text-xs text-muted-foreground">and {data.places.length - TOP_PLACES} more</p>
              )}
            </div>
          ),
        ]
      : []),
    () => (
      <div className="flex flex-col items-center justify-center text-center">
        <Heart className="mb-4 h-16 w-16 text-rose" fill="currentColor" />
        <h2 className="mb-2 font-display text-3xl font-bold text-foreground">Here's to another year</h2>
        <p className="mb-6 text-muted-foreground">
          {coupleNames} — {year}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button onClick={handleShare} disabled={sharing}>
            {sharing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Share2 className="mr-2 h-4 w-4" />}
            Share our year
          </Button>
          <Button onClick={onClose} variant="outline">
            Back to Moments
          </Button>
        </div>
      </div>
    ),
  ];

  const totalPages = slides.length;
  const next = () => setPage((p) => Math.min(p + 1, totalPages - 1));
  const prev = () => setPage((p) => Math.max(p - 1, 0));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -SWIPE_DISTANCE) next();
    else if (info.offset.x > SWIPE_DISTANCE) prev();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col bg-background"
    >
      <button onClick={onClose} className="absolute right-4 top-4 z-50 rounded-full bg-muted p-2 text-foreground hover:bg-muted/80" aria-label="Close">
        <X className="h-5 w-5" />
      </button>

      <div className="flex flex-1 items-center justify-center overflow-y-auto p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={page}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ duration: 0.3 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.2}
            onDragEnd={onDragEnd}
            className="w-full max-w-lg touch-pan-y"
          >
            {slides[page]()}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="flex items-center justify-between p-6">
        <Button variant="ghost" onClick={prev} disabled={page === 0} aria-label="Previous">
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div className="flex flex-wrap justify-center gap-1.5 px-2">
          {slides.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all ${i === page ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30"}`}
            />
          ))}
        </div>
        <Button variant="ghost" onClick={next} disabled={page === totalPages - 1} aria-label="Next">
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>
    </motion.div>
  );
}
