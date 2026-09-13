// An `html` dynamic page (NUXT_INTEGRATION.md §10) renders server-supplied markup.
// That markup lands in a `v-html` sink, and the payload is JSON a client can put
// anything into — so it is SANITIZED here rather than trusted, the same rule
// `backgroundStyle()` follows for the style sink and `iconImageSrc()` for an icon.
//
// Deliberately string-based, with no DOM: this runs during SSR, where there is no
// `DOMParser`, and the package has no DOMPurify dependency to lean on. The trade is
// that the parser must be conservative — anything it cannot confidently recognise is
// dropped, never passed through on the assumption it's probably fine.
//
// The model is an ALLOWLIST at three levels: which elements survive, which
// attributes survive on them, and which URL schemes an `href`/`src` may use.
// Everything outside those lists is removed. A tag that isn't allowed loses its
// markup but keeps its text, so unexpected-but-harmless wrappers degrade to their
// content instead of deleting it.

import { iconImageSrc } from "./iconSource";

/**
 * Elements removed WITH their contents. Two different reasons, both fatal:
 * `script`/`svg`/`math` can execute; `style`/`link`/`base`/`meta` can restyle or
 * re-target the whole host page from inside a page fragment. `form` is here
 * because a form posting to an attacker's origin inside a trusted admin panel is
 * a credible phishing surface, and no legitimate `html` page needs one — a form
 * page is what `type: "form"` is for.
 */
const FORBIDDEN_ELEMENTS = [
	"script",
	"style",
	"iframe",
	"object",
	"embed",
	"noscript",
	"template",
	"svg",
	"math",
	"form",
	"base",
	"link",
	"meta",
	"applet",
	"frame",
	"frameset",
];

/** Elements that survive. Anything else is unwrapped (markup dropped, text kept). */
const ALLOWED_ELEMENTS = new Set([
	"h1", "h2", "h3", "h4", "h5", "h6",
	"p", "br", "hr", "div", "span", "section", "article", "header", "footer",
	"ul", "ol", "li", "dl", "dt", "dd",
	"table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption",
	"a", "img", "figure", "figcaption",
	"strong", "b", "em", "i", "u", "s", "small", "sub", "sup", "mark",
	"code", "pre", "kbd", "samp", "blockquote", "q", "cite", "abbr", "time",
]);

/** Tags with no closing half — emitted self-closed so the output stays balanced. */
const VOID_ELEMENTS = new Set(["br", "hr", "img", "wbr"]);

/** Attributes allowed on every allowed element. */
const GLOBAL_ATTRIBUTES = new Set(["class", "title", "dir", "lang"]);

/**
 * Per-element attribute allowlist, merged with the global set.
 *
 * `style` is absent on purpose and must stay absent: it is the same CSS sink
 * `backgroundStyle()` exists to guard, and a style attribute can position an
 * element over the host's own chrome (clickjacking) with no script at all.
 * `id` is absent too — a matching id lets DOM clobbering shadow a real element.
 */
const ATTRIBUTES_BY_ELEMENT: Record<string, Set<string>> = {
	a: new Set(["href", "target", "rel"]),
	img: new Set(["src", "alt", "width", "height", "loading"]),
	th: new Set(["colspan", "rowspan", "scope", "align"]),
	td: new Set(["colspan", "rowspan", "align"]),
	ol: new Set(["start", "reversed"]),
	time: new Set(["datetime"]),
	abbr: new Set(["title"]),
};

/** Matches one tag, tolerating `>` inside a quoted attribute value. */
const TAG = /<(\/)?([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;

/** Matches one attribute: quoted, unquoted, or bare (valueless). */
const ATTRIBUTE =
	/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'`=<>]+)))?/g;

/** Escape the characters that could re-open markup from inside a text run. */
function escapeText(text: string): string {
	return text.replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Escape a value for re-emission inside a double-quoted attribute. */
function escapeAttribute(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/"/g, "&quot;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;");
}

/**
 * Resolve entities and strip the characters a URL scheme check can be smuggled
 * past. `javascript:` has a dozen spellings that all reach the same place —
 * `java&#115;cript:`, `java\tscript:`, `JavaScript&colon;`, a leading NUL — and a
 * scheme test that runs before this normalisation sees a string that doesn't match
 * any of its patterns and waves it through. So the test runs on THIS output, never
 * on the raw attribute.
 */
function normalizeUrl(value: string): string {
	return value
		.replace(/&#x([0-9a-f]+);?/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
		.replace(/&#(\d+);?/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
		.replace(/&colon;?/gi, ":")
		.replace(/&tab;?/gi, "")
		.replace(/&newline;?/gi, "")
		.replace(/&amp;?/gi, "&")
		// Control characters and ALL whitespace: a browser strips these while
		// resolving a scheme, so the check has to strip them too.
		.replace(/[\x00-\x1F\x7F]/g, "")
		.replace(/\s/g, "")
		.trim();
}

/** The safe `href` for a link, or null when the scheme isn't one we allow. */
function safeHref(value: string): string | null {
	const url = normalizeUrl(value);
	if (!url) return null;
	if (/^https?:\/\//i.test(url)) return url;
	if (/^mailto:[^\s]+$/i.test(url)) return url;
	if (/^tel:[+0-9()\-.]+$/i.test(url)) return url;
	// A same-page anchor, and a root-relative path — but `//host` leaves the
	// origin while looking relative, the case §6.0 calls out by name.
	if (/^#[\w-]*$/.test(url)) return url;
	if (/^\/(?!\/)/.test(url)) return url;
	return null;
}

/**
 * Whether an attribute is allowed on this element, before any value check.
 * Every `on*` handler is refused here, ahead of the allowlist, so adding a tag to
 * `ATTRIBUTES_BY_ELEMENT` can never accidentally admit one.
 */
function isAllowedAttribute(tag: string, name: string): boolean {
	if (name.startsWith("on")) return false;
	if (name === "style" || name === "id") return false;
	return GLOBAL_ATTRIBUTES.has(name) || Boolean(ATTRIBUTES_BY_ELEMENT[tag]?.has(name));
}

/** Rebuild an opening tag from only the attributes that survive validation. */
function buildOpenTag(tag: string, rawAttributes: string): string {
	const kept: string[] = [];
	let isBlankTarget = false;
	let hasRel = false;

	ATTRIBUTE.lastIndex = 0;
	let match: RegExpExecArray | null;

	while ((match = ATTRIBUTE.exec(rawAttributes)) !== null) {
		const name = match[1].toLowerCase();
		// A valueless attribute (`<td nowrap>`) yields undefined in every value group.
		const value = match[2] ?? match[3] ?? match[4] ?? "";

		if (!isAllowedAttribute(tag, name)) continue;

		if (name === "href") {
			const href = safeHref(value);
			if (!href) continue;
			kept.push(`href="${escapeAttribute(href)}"`);
			continue;
		}

		if (name === "src") {
			// One implementation of the image-source rule, shared with `LucideIcon`
			// and `backgroundStyle` — so `//evil.host/x.png` is refused in exactly
			// one place rather than re-derived here and allowed to drift.
			const src = iconImageSrc(normalizeUrl(value));
			if (!src) continue;
			kept.push(`src="${escapeAttribute(src)}"`);
			continue;
		}

		if (name === "target") {
			// Only `_blank` is worth keeping, and only alongside the rel below —
			// `_top`/`_parent` let a fragment navigate the frame that embeds it.
			if (value.toLowerCase() !== "_blank") continue;
			isBlankTarget = true;
			kept.push('target="_blank"');
			continue;
		}

		if (name === "rel") {
			hasRel = true;
			kept.push(`rel="${escapeAttribute(value)}"`);
			continue;
		}

		kept.push(`${name}="${escapeAttribute(value)}"`);
	}

	// `target="_blank"` without this hands the opened page a live `window.opener`
	// back into the panel. Forced rather than trusted to the payload.
	if (isBlankTarget && !hasRel) {
		kept.push('rel="noopener noreferrer"');
	}

	const attributes = kept.length ? ` ${kept.join(" ")}` : "";
	return VOID_ELEMENTS.has(tag) ? `<${tag}${attributes} />` : `<${tag}${attributes}>`;
}

/**
 * Sanitize server-supplied HTML for a `v-html` sink.
 *
 * Returns markup containing only allowlisted elements and attributes. A
 * non-string, or anything that sanitizes away to nothing, yields `""` — so a
 * caller can render the result unconditionally.
 */
export function sanitizeHtml(html: string | null | undefined): string {
	if (!html || typeof html !== "string") return "";

	let working = html;

	// 1. Comments first: `<!-- <script> -->` would otherwise hide a forbidden tag
	// from step 2, and conditional comments are executable in their own right.
	working = working.replace(/<!--[\s\S]*?-->/g, "");
	working = working.replace(/<![\s\S]*?>/g, "");
	working = working.replace(/<\?[\s\S]*?\?>/g, "");

	// 2. Forbidden elements, WITH their contents — an unwrapped `<script>` would
	// otherwise leave `alert(1)` behind as visible text.
	for (const element of FORBIDDEN_ELEMENTS) {
		working = working.replace(
			new RegExp(`<${element}\\b[^>]*>[\\s\\S]*?<\\/${element}\\s*>`, "gi"),
			"",
		);
		// An opening tag still standing means it was never closed. Everything after
		// it is inside an element we refuse to render, so it all goes — a blank page
		// is the right failure for markup we cannot establish the end of.
		working = working.replace(new RegExp(`<${element}\\b[\\s\\S]*$`, "i"), "");
		// And the void members of the list (base/link/meta), which have no pair.
		working = working.replace(new RegExp(`<${element}\\b[^>]*>`, "gi"), "");
	}

	// 3. Walk what's left, emitting only recognised tags. Text between tags is
	// escaped, so a stray `<` that never formed a tag cannot become one.
	let output = "";
	let cursor = 0;
	let match: RegExpExecArray | null;
	TAG.lastIndex = 0;

	while ((match = TAG.exec(working)) !== null) {
		const [raw, closing, rawTag, rawAttributes] = match;
		const tag = rawTag.toLowerCase();

		output += escapeText(working.slice(cursor, match.index));
		cursor = match.index + raw.length;

		// Not on the allowlist ⇒ unwrap: drop the markup, keep whatever it wrapped.
		if (!ALLOWED_ELEMENTS.has(tag)) continue;

		if (closing) {
			// A void element has no closing half; emitting one would unbalance the
			// tree the browser then has to guess its way out of.
			if (!VOID_ELEMENTS.has(tag)) output += `</${tag}>`;
			continue;
		}

		output += buildOpenTag(tag, rawAttributes ?? "");
	}

	output += escapeText(working.slice(cursor));
	return output;
}
