import { afterEach, describe, expect, it, vi } from "vitest";
import { parseLocalDate, todayLocalISO } from "./dates";

afterEach(() => vi.useRealTimers());

describe("parseLocalDate", () => {
  it("keeps the calendar day in the user's time zone", () => {
    const date = parseLocalDate("2026-03-05");
    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([2026, 2, 5, 0]);
  });

  it("keeps January 1 in its own year", () => {
    expect(parseLocalDate("2026-01-01").getFullYear()).toBe(2026);
  });
});

describe("todayLocalISO", () => {
  it("uses the local day when UTC is already on the next one", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-06T03:30:00Z")); // 9:30 pm on March 5 in Monterrey
    expect(todayLocalISO()).toBe("2026-03-05");
  });
});
