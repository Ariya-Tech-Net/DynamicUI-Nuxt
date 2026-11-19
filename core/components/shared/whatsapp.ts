/** wa.me takes digits only — no "+", spaces or dashes. Null without a number. */
export function whatsappLink(phone: string | null | undefined, message?: string | null): string | null {
	const digits = String(phone ?? "").replace(/\D/g, "");
	if (!digits) return null;
	return message ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : `https://wa.me/${digits}`;
}
