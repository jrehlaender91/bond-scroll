import { useMemo } from "react";
import { motion } from "framer-motion";
import { History } from "lucide-react";
import { format } from "date-fns";
import type { MomentWithImages } from "@/hooks/useMoments";
import { parseLocalDate } from "@/lib/dates";

// How many days around today's date still count as "this week" in past years.
const WINDOW_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

interface Memory {
  moment: MomentWithImages;
  yearsAgo: number;
  sameDay: boolean;
}

function findMemories(moments: MomentWithImages[], today: Date): Memory[] {
  const memories: Memory[] = [];
  for (const moment of moments) {
    const date = parseLocalDate(moment.moment_date);
    const yearsAgo = today.getFullYear() - date.getFullYear();
    if (yearsAgo < 1) continue;
    const anniversary = new Date(today.getFullYear(), date.getMonth(), date.getDate());
    const diffDays = Math.round(Math.abs(anniversary.getTime() - today.getTime()) / DAY_MS);
    if (diffDays <= WINDOW_DAYS) memories.push({ moment, yearsAgo, sameDay: diffDays === 0 });
  }
  return memories.sort((a, b) => Number(b.sameDay) - Number(a.sameDay) || a.yearsAgo - b.yearsAgo);
}

function label({ yearsAgo, sameDay }: Memory) {
  const ago = yearsAgo === 1 ? "1 year ago" : `${yearsAgo} years ago`;
  return sameDay ? `${ago} today` : `${ago} this week`;
}

interface OnThisDayProps {
  moments: MomentWithImages[];
  onOpen: (moment: MomentWithImages) => void;
}

export function OnThisDay({ moments, onOpen }: OnThisDayProps) {
  const memories = useMemo(() => {
    const now = new Date();
    return findMemories(moments, new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  }, [moments]);

  if (memories.length === 0) return null;

  return (
    <section className="mb-8">
      <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-foreground">
        <History className="h-5 w-5 text-rose" />
        On this day
      </h2>
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
        {memories.map((memory, i) => {
          const { moment } = memory;
          return (
            <motion.button
              key={moment.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              onClick={() => onOpen(moment)}
              className="flex w-72 shrink-0 snap-start items-center gap-3 rounded-2xl border bg-blush/60 p-3 text-left transition-colors hover:bg-blush"
            >
              {moment.images[0] ? (
                <img src={moment.thumbs[0]} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-background/60">
                  <History className="h-6 w-6 text-rose" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-rose">{label(memory)}</p>
                <p className="truncate font-display text-base font-semibold text-foreground">{moment.title}</p>
                <p className="text-xs text-muted-foreground">{format(parseLocalDate(moment.moment_date), "MMMM d, yyyy")}</p>
              </div>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
