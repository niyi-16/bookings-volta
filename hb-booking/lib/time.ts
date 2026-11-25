// Dates are local "YYYY-MM-DD" strings in the shop's time zone; hours are 0–24 integers.

export const SHOP_TZ = process.env.SHOP_TZ || "America/Halifax";

export type OpeningHours = Record<number, { open: number; close: number }>;

/** Today's date and the current hour in the shop's time zone. */
export function shopNow(now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: SHOP_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

function toUtc(date: string) {
  return new Date(`${date}T00:00:00Z`);
}

export function addDays(date: string, days: number) {
  const d = toUtc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function weekday(date: string) {
  return toUtc(date).getUTCDay();
}

export function isDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(toUtc(value).getTime());
}

/** The next `count` days the shop is open, starting today (today is skipped once it has closed). */
export function upcomingOpenDays(hours: OpeningHours, count = 6, now = shopNow()) {
  const days: string[] = [];
  for (let i = 0; i < 28 && days.length < count; i++) {
    const date = addDays(now.date, i);
    const h = hours[weekday(date)];
    if (!h) continue;
    if (i === 0 && now.hour >= h.close - 1) continue;
    days.push(date);
  }
  return days;
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", ...opts });
const shortWeekday = fmt({ weekday: "short" });
const longDay = fmt({ weekday: "long", month: "short", day: "numeric" });
const mediumDay = fmt({ weekday: "short", month: "short", day: "numeric" });

export function dayLabels(date: string, today: string) {
  const d = toUtc(date);
  return {
    short: shortWeekday.format(d).replace(".", ""),
    num: String(d.getUTCDate()),
    long: longDay.format(d).replace(".", ""),
    medium: mediumDay.format(d).replace(".", ""),
    isToday: date === today,
    isTomorrow: date === addDays(today, 1),
  };
}

export function friendlyDay(date: string, today: string) {
  const l = dayLabels(date, today);
  if (l.isToday) return `Today, ${l.medium.split(", ")[1] ?? l.num}`;
  if (l.isTomorrow) return `Tomorrow, ${l.medium.split(", ")[1] ?? l.num}`;
  return l.long;
}

function h12(h: number) {
  const x = h % 12;
  return x === 0 ? 12 : x;
}
function meridiem(h: number) {
  return h % 24 >= 12 ? "pm" : "am";
}

/** "5–7 pm", "11 am–1 pm", "10 am". */
export function formatRange(start: number, end?: number) {
  if (end === undefined) return `${h12(start)} ${meridiem(start)}`;
  if (meridiem(start) === meridiem(end)) return `${h12(start)}–${h12(end)} ${meridiem(end)}`;
  return `${h12(start)} ${meridiem(start)}–${h12(end)} ${meridiem(end)}`;
}

export function hoursBetween(open: number, close: number) {
  return Array.from({ length: close - open }, (_, i) => open + i);
}
