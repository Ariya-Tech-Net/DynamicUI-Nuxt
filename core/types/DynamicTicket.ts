// Support tickets (NUXT_INTEGRATION.md §16) — the payloads the backend's ticket
// portals send. One shape for every portal; what differs per audience (internal
// notes, the assignee, `permissions`) is decided by the server, not filtered here.

import type { VoiceSettings } from "../composables/useVoiceInput";

/** A status / priority / category value with its label and badge colours. */
export interface TicketOption {
	value: string;
	label: string;
	color?: { background_color: string; text_color: string };
}

/** GET {portal}/meta */
export interface TicketMeta {
	portal: { key: string; role: "owner" | "agent" };
	statuses: TicketOption[];
	priorities: TicketOption[];
	categories: TicketOption[];
	defaults: { priority: string; category: string };
	limits: { subject: number; body: number };
	related: { type: string; label: string }[];
	voice: VoiceSettings;
}

/** Anyone on a ticket — owner, assignee, message author. */
export interface TicketParticipant {
	kind: string | null;
	kind_label: string | null;
	/** Pre-package alias of `kind` ("customer" | "driver" | "admin"). */
	role?: string | null;
	id: string | number | null;
	name: string | null;
	avatar: string | null;
	/** Agent portals only: where the owner's own page is. */
	url?: string | null;
	/** Assignee only. */
	is_me?: boolean;
}

export interface TicketMessage {
	id: string;
	side: "owner" | "agent" | "system";
	body: string;
	is_internal: boolean;
	is_mine: boolean;
	sender: TicketParticipant | null;
	event: { type: "status"; from: string; to: string; from_label: string; to_label: string } | null;
	voice: { language?: string; engine?: string } | null;
	created_at: string;
}

export interface Ticket {
	id: string;
	reference: string;
	subject: string;
	category: string;
	category_label: string;
	priority: string;
	priority_label: string;
	status: string;
	status_label: string;
	is_closed: boolean;
	/** Whose turn it is. */
	awaiting: "owner" | "agent" | null;
	owner: TicketParticipant;
	related: { type: string | null; id: string; label: string | null; url: string | null } | null;
	messages_count?: number;
	latest_message?: TicketMessage | null;
	messages?: TicketMessage[];
	permissions: {
		can_reply: boolean;
		can_close: boolean;
		can_update: boolean;
		can_delete: boolean;
		can_internal: boolean;
	};
	/** `tickets.csat` on: the owner's rating; null when CSAT is off. */
	csat?: { rating: number | null; comment: string | null; rated_at: string | null; can_rate: boolean } | null;
	/** Agent portals only, `tickets.sla` on: where the ticket stands against its deadlines. */
	sla?: {
		state: "on_track" | "due_soon" | "breached" | "met" | null;
		state_label: string | null;
		color: { background_color: string; text_color: string };
		first_response_due_at: string | null;
		resolution_due_at: string | null;
		first_responded_at: string | null;
		resolved_at: string | null;
	} | null;
	/** Agent portals only. */
	assignee?: TicketParticipant | null;
	portal?: string | null;
	last_message_at: string | null;
	closed_at: string | null;
	created_at: string;
}

/** What an owner sends to open one. */
export interface TicketDraft {
	subject: string;
	body: string;
	category?: string;
	priority?: string;
	related_type?: string;
	related_id?: string;
	voice?: { language: string; engine: string } | null;
}
