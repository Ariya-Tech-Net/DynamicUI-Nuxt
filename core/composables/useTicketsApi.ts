import { useDynamicUi } from "../context";
import type { Ticket, TicketDraft, TicketMeta } from "../types/DynamicTicket";

/**
 * The client for ONE ticket portal (§16), addressed by its base path —
 * `"customer/tickets"`, `"admin/tickets"`. Requests go through the host's HTTP
 * adapter, which is what carries that portal's token; the component never knows
 * which guard it is talking to, and does not need to.
 *
 *     const api = useTicketsApi("customer/tickets");
 *     const { data } = await api.list({ status: "active" });
 */

// `meta` is the same for every screen of a portal and rarely changes, so it is
// fetched once per base and shared — the list, the form and the thread on one
// page would otherwise each ask for it.
const metaCache = new Map<string, Promise<TicketMeta>>();

export function useTicketsApi(base: string) {
	const { http } = useDynamicUi();
	const root = base.replace(/\/+$/, "");
	const url = (path = "") => `${root}${path}`;

	const meta = (fresh = false): Promise<TicketMeta> => {
		if (fresh || !metaCache.has(root)) {
			const pending = http<{ meta: TicketMeta }>(url("/meta")).then((r) => r.meta);
			// A failed request must not be cached, or the screen stays broken until reload.
			pending.catch(() => metaCache.delete(root));
			metaCache.set(root, pending);
		}
		return metaCache.get(root)!;
	};

	return {
		base: root,
		meta,
		list: (query: Record<string, any> = {}) =>
			http<{ tickets: { data: Ticket[]; current_page: number; last_page: number; total: number } }>(url(""), { query }).then(
				(r) => r.tickets,
			),
		show: (id: string) => http<{ ticket: Ticket }>(url(`/${id}`)).then((r) => r.ticket),
		open: (draft: TicketDraft) =>
			http<{ ticket: Ticket; message?: string }>(url(""), { method: "POST", body: draft, contentType: "application/json" }),
		reply: (id: string, body: string, extra: { internal?: boolean; voice?: TicketDraft["voice"] } = {}) =>
			http<{ ticket: Ticket; message?: string }>(url(`/${id}/reply`), {
				method: "POST",
				body: { body, ...(extra.internal ? { internal: true } : {}), ...(extra.voice ? { voice: extra.voice } : {}) },
				contentType: "application/json",
			}),
		rate: (id: string, rating: number, comment?: string | null) =>
			http<{ ticket: Ticket; message?: string }>(url(`/${id}/rating`), {
				method: "POST",
				body: { rating, ...(comment ? { comment } : {}) },
				contentType: "application/json",
			}),
		close: (id: string) => http<{ ticket: Ticket; message?: string }>(url(`/${id}/close`), { method: "POST" }),
		update: (id: string, changes: { status?: string; priority?: string; category?: string; assignee?: string | null }) =>
			http<{ ticket: Ticket; message?: string }>(url(`/${id}/update`), { method: "POST", body: changes, contentType: "application/json" }),
		remove: (id: string) => http<{ message?: string }>(url(`/${id}`), { method: "DELETE" }),
	};
}

export type TicketsApi = ReturnType<typeof useTicketsApi>;

/**
 * Only same-site paths and http(s) URLs become links — a server value reaches an
 * `href`, and `javascript:` must not. Anything else renders as plain text.
 */
export function safeTicketLink(url: unknown): string | null {
	if (typeof url !== "string") return null;
	return /^\/(?!\/)/.test(url) || /^https?:\/\//i.test(url) ? url : null;
}

/**
 * A ticket subject from dictated text: its first sentence, cut at a word boundary
 * to fit `max`. Lets one spoken description fill BOTH fields — the whole text
 * becomes the message, its opening becomes the subject — which is the point of
 * dictating a ticket rather than typing two boxes.
 *
 * Splits on Latin and Arabic-script sentence ends (`.`, `!`, `?`, `؟`, `۔`).
 */
export function subjectFromSpeech(text: string, max = 150): string {
	const clean = text.replace(/\s+/g, " ").trim();
	if (!clean) return "";

	const first = clean.split(/(?<=[.!?؟۔])\s|\n/)[0].replace(/[.!?؟۔،,]+$/, "").trim() || clean;
	if (first.length <= max) return first;

	const cut = first.slice(0, max - 1);
	const space = cut.lastIndexOf(" ");
	return `${(space > max / 2 ? cut.slice(0, space) : cut).trim()}…`;
}
