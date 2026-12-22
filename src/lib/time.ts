export function todayDateString(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function nowTimeLabel(d: Date = new Date()): string {
  return d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

const MANILA_TZ = "Asia/Manila";

/**
 * Current date ("YYYY-MM-DD") and time ("08:02 AM") in Philippine time,
 * regardless of the server's own timezone (Vercel runs in UTC). Use this in
 * any server-side code that stamps a time-in/out, so it matches what
 * students see on their phones.
 */
export function manilaNow(d: Date = new Date()): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: MANILA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(d);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const hour = get("hour").padStart(2, "0");

  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    // Built by hand with a plain space so it always matches isValidTimeString().
    time: `${hour}:${get("minute")} ${get("dayPeriod").toUpperCase()}`,
  };
}

/** e.g. "Dec 17, 2026, 7:28 AM" in Philippine time. */
export function formatDateTimeLabel(value: string | Date): string {
  return new Date(value).toLocaleString("en-US", {
    timeZone: MANILA_TZ,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function formatDateLabel(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}
