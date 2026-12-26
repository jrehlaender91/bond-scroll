import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MomentWithImages } from "@/hooks/useMoments";
import { OnThisDay } from "./OnThisDay";

// The component only needs the type from this module; the real one connects to Supabase.
vi.mock("@/hooks/useMoments", () => ({}));

const moment = (title: string, moment_date: string): MomentWithImages => ({
  id: title,
  title,
  moment_date,
  content: "",
  location: null,
  created_by: "user",
  couple_id: "couple",
  created_at: `${moment_date}T12:00:00Z`,
  images: [],
  thumbs: [],
  imagePaths: [],
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-06-15T18:00:00Z"));
});
afterEach(() => vi.useRealTimers());

const show = (...moments: MomentWithImages[]) => render(<OnThisDay moments={moments} onOpen={() => {}} />);

describe("OnThisDay", () => {
  it("shows a moment from the same day last year", () => {
    show(moment("Beach trip", "2025-06-15"));
    expect(screen.getByText(/Beach trip/)).toBeInTheDocument();
    expect(screen.getByText(/1 year ago today/)).toBeInTheDocument();
  });

  it("shows a nearby day as this week", () => {
    show(moment("Concert", "2024-06-18"));
    expect(screen.getByText(/2 years ago this week/)).toBeInTheDocument();
  });

  it("leaves out this year's moments and distant dates", () => {
    show(moment("Today", "2026-06-15"), moment("Too far", "2025-06-19"));
    expect(screen.queryByText(/Today/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Too far/)).not.toBeInTheDocument();
  });
});
