export const APP_TZ = "Asia/Jakarta";
const OFFSET = "+07:00";

function dateParts(value: Date): Record<string, string> {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

/** Today's date (YYYY-MM-DD) in Jakarta time. */
export function todayJakarta(): string {
  const p = dateParts(new Date());
  return `${p.year}-${p.month}-${p.day}`;
}

/** Current month (YYYY-MM) in Jakarta time. */
export function currentMonth(): string {
  return todayJakarta().slice(0, 7);
}

export function parseMonthParam(value: string | undefined): string {
  return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : currentMonth();
}

export function monthBounds(month: string): { start: string; end: string } {
  const [y, m] = month.split("-").map(Number);
  const start = `${month}-01`;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { start, end: `${month}-${String(lastDay).padStart(2, "0")}` };
}

export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(month: string): string {
  const d = new Date(`${month}-01T00:00:00${OFFSET}`);
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: APP_TZ,
    month: "long",
    year: "numeric",
  }).format(d);
}

export function formatDateID(
  value: string | Date | null | undefined,
  options: { weekday?: boolean; short?: boolean } = {},
): string {
  if (!value) return "—";
  const date =
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T00:00:00${OFFSET}`)
      : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: APP_TZ,
    weekday: options.weekday ? "long" : undefined,
    day: "numeric",
    month: options.short ? "short" : "long",
    year: "numeric",
  }).format(date);
}

export function formatTimeID(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: APP_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatDateTimeID(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return `${formatDateID(value, { short: true })}, ${formatTimeID(value)}`;
}

export function formatMinutes(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return "0 mnt";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} mnt`;
  return m ? `${h} j ${m} mnt` : `${h} jam`;
}

export function formatRupiah(value: number | string): string {
  const n = typeof value === "string" ? Number(value) : value;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(n) ? n : 0);
}

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Convert a Jakarta date + HH:MM into an ISO timestamp. */
export function jakartaToISO(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !HHMM.test(time)) return null;
  const iso = new Date(`${date}T${time}:00${OFFSET}`);
  return Number.isNaN(iso.getTime()) ? null : iso.toISOString();
}

/** Convert a datetime-local value (understood as Jakarta time) to ISO. */
export function localInputToISO(value: string): string | null {
  if (!value) return null;
  const m = value.match(/^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/);
  if (!m) return null;
  const iso = new Date(`${m[1]}T${m[2]}:${m[3]}:00${OFFSET}`);
  return Number.isNaN(iso.getTime()) ? null : iso.toISOString();
}

/** ISO timestamp to `YYYY-MM-DDTHH:MM` in Jakarta, for datetime-local inputs. */
export function isoToLocalInput(value: string | null): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}T${map.hour === "24" ? "00" : map.hour}:${map.minute}`;
}

export function timeShort(value: string | null | undefined): string {
  if (!value) return "—";
  return value.slice(0, 5);
}
