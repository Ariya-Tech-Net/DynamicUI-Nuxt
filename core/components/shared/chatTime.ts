// Times and day labels for the chat components (§18.5). Latin digits, the host's
// locale — the same rule as formatDate, so server and browser render the same text.
export function chatTime(iso: string | null | undefined, locale?: string): string {
	const d = iso ? new Date(iso) : null;
	if (!d || Number.isNaN(d.getTime())) return "";
	return new Intl.DateTimeFormat(`${locale ?? "en"}-u-nu-latn`, { hour: "numeric", minute: "2-digit" }).format(d);
}

export function chatDay(iso: string | null | undefined, locale: string | undefined, t: (k: string) => string): string {
	const d = iso ? new Date(iso) : null;
	if (!d || Number.isNaN(d.getTime())) return "";
	const today = new Date();
	const yesterday = new Date(today.getTime() - 86_400_000);
	if (d.toDateString() === today.toDateString()) return t("chat.today");
	if (d.toDateString() === yesterday.toDateString()) return t("chat.yesterday");
	return new Intl.DateTimeFormat(`${locale ?? "en"}-u-nu-latn`, { day: "numeric", month: "short" }).format(d);
}

/** Today → the time; earlier → the day label. For list rows. */
export function chatWhen(iso: string | null | undefined, locale: string | undefined, t: (k: string) => string): string {
	const d = iso ? new Date(iso) : null;
	if (!d || Number.isNaN(d.getTime())) return "";
	return d.toDateString() === new Date().toDateString() ? chatTime(iso, locale) : chatDay(iso, locale, t);
}
