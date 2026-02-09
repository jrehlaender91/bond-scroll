import { useState, useCallback, useEffect } from "react";
import type { Moment } from "@/types/moment";

const STORAGE_KEY = "couple-moments";

export function useMoments() {
  const [moments, setMoments] = useState<Moment[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(moments));
  }, [moments]);

  const addMoment = useCallback((moment: Omit<Moment, "id" | "createdAt">) => {
    const newMoment: Moment = {
      ...moment,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    setMoments((prev) => [newMoment, ...prev]);
    return newMoment;
  }, []);

  const deleteMoment = useCallback((id: string) => {
    setMoments((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const sortedMoments = [...moments].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  return { moments: sortedMoments, addMoment, deleteMoment };
}
