import type { IDynamicFormInput } from "../types/IDynamicForm";

// Translated fields arrive as SIBLINGS that differ only by a trailing locale key —
// `name_translations[ar]`, `name_translations[ku]`, `name_translations[en]` — each a
// full input with its own label ("Name (Arabic)", "Name (Kurdish)", …). Rendered as
// they come, three languages × two fields is six boxes before the form reaches its
// first real question.
//
// This folds such a run into ONE group the form renders as a single field with
// language tabs (TranslatableField). Purely presentational: every input still exists,
// keeps its own name, value, error and submit key, so nothing changes for the backend
// and a fill action ("Translate", §2.18) fills the other tabs exactly as before.
//
// A run only folds when it is unambiguous: two or more CONSECUTIVE inputs of the same
// type, whose names share a base and end in a locale-shaped key. Anything else is
// left alone — a false positive would hide a field behind a tab.

export interface TranslationMember {
	/** The locale key from the name: "ar", "en", "pt-BR". */
	lang: string;
	/** What the tab shows: the label's "(…)" part when present, else the key. */
	tab: string;
	input: IDynamicFormInput;
}

export interface TranslationGroup {
	kind: "translations";
	/** The shared name, e.g. `name_translations`. Stable key for v-for. */
	base: string;
	/** The field label without its language part: "Name". */
	label: string;
	members: TranslationMember[];
}

export type FormRenderItem<T> = { kind: "input"; input: T } | TranslationGroup;

/** `name_translations[en]` → ["name_translations", "en"]. */
const LANG_KEY = /^(.*)\[([a-z]{2,3}(?:[-_][A-Za-z]{2,4})?)\]$/;

/** "الاسم (العربية)" → ["الاسم", "العربية"]; no parentheses → [label, null]. */
function splitLabel(label: string | undefined): [string, string | null] {
	const m = (label ?? "").match(/^(.*?)\s*[(（]([^()（）]+)[)）]\s*$/);
	return m ? [m[1].trim(), m[2].trim()] : [(label ?? "").trim(), null];
}

function asInput(item: unknown): IDynamicFormInput | null {
	const input = item as IDynamicFormInput;
	return input && typeof input === "object" && typeof input.name === "string" && input.type !== "container"
		? input
		: null;
}

/**
 * The inputs as render items, with translation runs folded into groups. Generic over
 * the item type so a container's mixed list (inputs AND sub-containers) passes through
 * untouched apart from the runs.
 */
export function groupTranslations<T>(items: T[] | null | undefined): FormRenderItem<T>[] {
	const out: FormRenderItem<T>[] = [];
	const list = items ?? [];

	for (let i = 0; i < list.length; ) {
		const first = asInput(list[i]);
		const head = first?.type !== "hidden" ? first?.name.match(LANG_KEY) : null;

		if (first && head) {
			const run: TranslationMember[] = [];
			let j = i;
			while (j < list.length) {
				const candidate = asInput(list[j]);
				const m = candidate?.name.match(LANG_KEY);
				if (!candidate || !m || m[1] !== head[1] || candidate.type !== first.type) break;
				const [, tabFromLabel] = splitLabel(candidate.label);
				run.push({ lang: m[2], tab: tabFromLabel ?? m[2].toUpperCase(), input: candidate });
				j++;
			}
			if (run.length >= 2) {
				out.push({ kind: "translations", base: head[1], label: splitLabel(first.label)[0], members: run });
				i = j;
				continue;
			}
		}

		out.push({ kind: "input", input: list[i] });
		i++;
	}

	return out;
}
