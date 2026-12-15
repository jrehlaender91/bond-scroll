// moment_date is a calendar date ("2026-03-05") with no time zone.
// `new Date("2026-03-05")` reads it as UTC midnight, which is the day before in the Americas,
// so always build dates from their parts in the user's local time.
export function parseLocalDate(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function todayLocalISO(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
