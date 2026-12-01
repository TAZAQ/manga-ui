// Date math for MCalendar. Dates are `YYYY-MM-DD` strings outside and UTC midnights inside, so no time zone or
// daylight-saving shift can move a day.

const DAY = 86_400_000;
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `YYYY-MM-DD` → UTC midnight, or `undefined` for anything else (including '2026-02-30'). */
export function parse(s: string | undefined): Date | undefined {
  const m = s ? ISO.exec(s) : null;
  if (!m) return undefined;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return iso(d) === s ? d : undefined;
}

/** UTC midnight → `YYYY-MM-DD`. */
export function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Today in the reader's own time zone, as `YYYY-MM-DD`. */
export function today(now = new Date()): string {
  return iso(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

export function addDays(s: string, n: number): string {
  return iso(new Date((parse(s)?.getTime() ?? 0) + n * DAY));
}

/** Same day `n` months on; the 31st lands on the month's last day. */
export function addMonths(s: string, n: number): string {
  const d = parse(s) ?? new Date(0);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + n;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return iso(new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), last))));
}

/** Clamp into `[min, max]`; ISO strings compare correctly as text. */
export function clampDate(s: string, min?: string, max?: string): string {
  if (min && s < min) return min;
  if (max && s > max) return max;
  return s;
}

/** The first of `wanted` that is a usable language tag (say, a prop, then `<html lang>`), else the browser's own. */
export function pickLocale(...wanted: (string | undefined)[]): string {
  for (const w of wanted) {
    if (!w) continue;
    try {
      return new Intl.DateTimeFormat(w).resolvedOptions().locale;
    } catch {
      // not a language tag: try the next one
    }
  }
  return new Intl.DateTimeFormat().resolvedOptions().locale;
}

// Regions whose week starts on Sunday, for engines without Intl.Locale#getWeekInfo (older Firefox and Safari).
// shortcut: Saturday-first regions (some Arab states) fall back to Sunday or Monday; ask CLDR if one matters.
const SUNDAY = new Set(['US', 'CA', 'MX', 'BR', 'JP', 'KR', 'TW', 'HK', 'PH', 'IL', 'SA', 'ZA', 'IN', 'AU']);

/** First day of the week for a locale: 0 is Sunday, 1 Monday … 6 Saturday. */
export function weekStart(locale: string): number {
  const loc = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
  const info = loc.getWeekInfo?.() ?? loc.weekInfo;
  if (info) return info.firstDay % 7;
  const region = loc.maximize().region ?? '';
  return SUNDAY.has(region) ? 0 : 1;
}

/** The 42 days (six full weeks) shown for the month holding `s`, starting on `first`. */
export function monthGrid(s: string, first: number): string[] {
  const d = parse(s) ?? new Date(0);
  const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  const lead = (start.getUTCDay() - first + 7) % 7;
  const from = iso(new Date(start.getTime() - lead * DAY));
  return Array.from({ length: 42 }, (_, i) => addDays(from, i));
}
