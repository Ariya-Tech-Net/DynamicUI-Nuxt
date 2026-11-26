/**
 * The text ↔ value rules of `DateInput`: the field shows `dd/mm/yyyy` (or
 * `dd/mm/yyyy HH:mm`), the model holds ISO `yyyy-mm-dd` (or `yyyy-mm-ddTHH:mm`, what
 * `<input type="datetime-local">` used to emit). Pure, so they can be checked in Node.
 */

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * A model value as the field shows it, or '' when there is none or it is not a date.
 * Reads the leading `yyyy-mm-dd` (and `THH:mm` / ` HH:mm`) as written — never through
 * `new Date()`, which shifts a bare date to UTC and could print the day before.
 */
export function formatDateInput(value: unknown, withTime = false): string {
    if (value === null || value === undefined || value === "") return "";
    const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
    if (!m) return "";
    const date = `${m[3]}/${m[2]}/${m[1]}`;
    if (!withTime) return date;
    return `${date} ${m[4] ?? "00"}:${m[5] ?? "00"}`;
}

/**
 * Field text → ISO, or null when it is incomplete or not a real calendar date
 * (31/02/2026, 13th month, 25:00). The year must be four digits: `1/1/26` is not
 * guessed at, because guessing the century is how 2026 becomes 1926.
 */
export function parseDateInput(text: string, withTime = false): string | null {
    const m = withTime
        ? text.trim().match(/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/)
        : text.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) return null;

    const [day, month, year] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (year < 1000 || month < 1 || month > 12 || day < 1) return null;
    // Day 0 of the NEXT month is the last day of this one — leap years included.
    if (day > new Date(year, month, 0).getDate()) return null;

    const iso = `${m[3]}-${m[2]}-${m[1]}`;
    if (!withTime) return iso;

    const [hour, minute] = [Number(m[4]), Number(m[5])];
    if (hour > 23 || minute > 59) return null;
    return `${iso}T${pad(hour)}:${pad(minute)}`;
}

/**
 * What a keystroke leaves in the box: its digits, with the separators put in as the
 * user reaches them — `2611` → `26/11`, `26112026` → `26/11/2026`. Anything typed
 * that is not a digit is dropped, so `26-11-2026` and `26.11.2026` paste correctly.
 */
export function maskDateDigits(raw: string, withTime = false): string {
    const digits = raw.replace(/\D/g, "").slice(0, withTime ? 12 : 8);
    let out = "";
    for (let i = 0; i < digits.length; i++) {
        if (i === 2 || i === 4) out += "/";
        if (i === 8) out += " ";
        if (i === 10) out += ":";
        out += digits[i];
    }
    return out;
}
