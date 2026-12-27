import { useEffect, useState } from "react";
import { todayLocalISO } from "@/lib/dates";

/**
 * Today's local date ("2027-01-01"), kept current: the installed iPhone app can stay open
 * in the background for days, across midnight and across New Year.
 */
export function useToday(): string {
  const [today, setToday] = useState(todayLocalISO);
  useEffect(() => {
    const check = () => setToday(todayLocalISO());
    const timer = window.setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
    };
  }, []);
  return today;
}
