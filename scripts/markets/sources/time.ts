/** Today's date in a time zone, as 2026-12-22. */
export const dayIn = (timeZone: string, now = new Date()) => now.toLocaleDateString("sv-SE", { timeZone });
/** The last second of a calendar day in a time zone, as a UTC time. */
export function endOfDay(day: string, timeZone: string) {
  const guess = Date.parse(`${day}T23:59:59Z`);
  const there = Date.parse(new Date(guess).toLocaleString("sv-SE", { timeZone }).replace(" ", "T") + "Z");
  return new Date(guess - (there - guess)).toISOString().replace(".000Z", "Z");
}
