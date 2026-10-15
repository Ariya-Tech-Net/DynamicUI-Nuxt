/**
 * A date in the given BCP-47 locale (the host's active language — `config.locale`).
 * Without one this was the RUNTIME's locale: Node's on the server and the browser's on
 * the client, so an Arabic portal showed `10/3/2026` and SSR could disagree with the
 * hydrated client on the same cell.
 */
export function formatDate(dateString: string, locale?: string) {
    return formatDateMedium(dateString, locale);
}

/**
 * Parse an API date. A bare `yyyy-MM-dd` is read as a LOCAL calendar date: `new Date()`
 * treats it as UTC midnight, so everywhere west of Greenwich it rendered as the day
 * BEFORE — a birthday on the 26th printed as the 25th.
 */
export function parseDate(value: unknown): Date | null {
    if (value === null || value === undefined || value === "") return null;
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
    const raw = String(value);
    const dateOnly = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const parsed = dateOnly
        ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
        : new Date(raw);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

// Latin digits in every locale. Arabic's default numbering system is Arabic-Indic
// (٢٦/٨/٢٠٢٦), which nothing else in the panel uses — phone numbers, prices and ids
// are all Latin — so a date was the one value on the row in a different script.
const LATN = { numberingSystem: "latn" } as const;

/** "26 Aug 2026" / "26 أغسطس 2026" — the readable default for a date cell. */
/**
 * The locale as `Intl` should read it. The hosts' `ku` is SORANI (Arabic script), but
 * to ICU `ku` is Kurmanji, which it has no calendar data for — so a Kurdish panel's
 * dates came out in English ("Aug 26, 2026"). Sorani is `ckb` there ("26ی ئابی 2026").
 */
export function intlLocale(locale?: string): string | undefined {
    if (!locale) return undefined;
    return /^ku(?:[-_]|$)/i.test(locale) && !/latn/i.test(locale) ? "ckb" : locale;
}

export function formatDateMedium(value: unknown, locale?: string): string {
    const date = parseDate(value);
    if (!date) return value ? String(value) : "";
    try {
        // Spelled out rather than `dateStyle: "medium"`: ICU's medium style for Arabic
        // is all-numeric (26/08/2026), which is exactly the ambiguity this replaces.
        return new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", year: "numeric", ...LATN }).format(date);
    }
    catch {
        return date.toLocaleDateString();
    }
}

/** The full stamp for a tooltip: long date, plus the time when the value has one. */
export function formatDateFull(value: unknown, locale?: string): string {
    const date = parseDate(value);
    if (!date) return "";
    const hasTime = !/^\d{4}-\d{2}-\d{2}$/.test(String(value));
    try {
        return new Intl.DateTimeFormat(intlLocale(locale), {
            dateStyle: "full",
            ...(hasTime ? { timeStyle: "short" } : {}),
            ...LATN,
        }).format(date);
    }
    catch {
        return date.toString();
    }
}

/**
 * "3 days ago", "in 2 hours", "yesterday" — for a value within the last/next WEEK,
 * else null (the caller shows the absolute date). Past a week a relative stamp stops
 * helping: "5 weeks ago" makes the reader do the arithmetic the date already did.
 *
 * Day granularity is what keeps SSR and the hydrated client agreeing: they render
 * seconds apart, which only changes the answer across a minute/hour boundary.
 */
export function formatRelative(value: unknown, locale?: string, now: number = Date.now()): string | null {
    const date = parseDate(value);
    if (!date) return null;
    const diffMs = date.getTime() - now;
    const abs = Math.abs(diffMs);
    const HOUR = 3_600_000, DAY = 24 * HOUR;
    if (abs > 7 * DAY) return null;
    try {
        const rtf = new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: "auto", ...LATN } as Intl.RelativeTimeFormatOptions);
        // A date-only value has no hours to speak of — count it in days.
        const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(String(value));
        if (!dateOnly && abs < DAY) {
            return abs < HOUR
                ? rtf.format(Math.round(diffMs / 60_000), "minute")
                : rtf.format(Math.round(diffMs / HOUR), "hour");
        }
        // CALENDAR days, not elapsed 24h blocks: something from 23:00 yesterday is
        // "yesterday" at 09:00 today, though only ten hours have passed — and rounding
        // elapsed time called a date-only "yesterday" "2 days ago" past noon.
        const midnight = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
        return rtf.format(Math.round((midnight(date.getTime()) - midnight(now)) / DAY), "day");
    }
    catch {
        return null;
    }
}

/**
 * A number cell's text: locale grouping ("12,500"), Latin digits, at most two
 * decimals. Anything that is not a finite number comes back untouched — an API that
 * already formatted it ("1,200 SYP") knows better than we do.
 */
export function formatNumber(value: unknown, locale?: string): string {
    if (value === null || value === undefined || value === "") return "";
    const n = typeof value === "number" ? value : Number(String(value).trim());
    if (!Number.isFinite(n) || (typeof value === "string" && !/^-?\d+(\.\d+)?$/.test(value.trim()))) {
        return String(value);
    }
    try {
        return new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 2, ...LATN }).format(n);
    }
    catch {
        return String(value);
    }
}

/** True for a value that reads as the number zero — muted in a cell, not hidden. */
export function isZeroValue(value: unknown): boolean {
    if (value === 0) return true;
    return typeof value === "string" && /^-?0+(\.0+)?$/.test(value.trim());
}
