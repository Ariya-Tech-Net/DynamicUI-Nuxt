import { iconImageSrc } from "./iconSource";

// A page-level `background` (NUXT_INTEGRATION.md §2.16 / §6.7): a show page, a
// form or a tabbed form may carry its own backdrop — a brand colour on a tenant's
// portal, a watermark behind a certificate form.
//
// The value lands in a `style` sink, and the payload is JSON a client can put
// anything into, so it is VALIDATED rather than interpolated (the same rule the
// `_row_color` row tint follows). Anything that isn't a recognised colour or image
// source yields `undefined` and the surface keeps its default.

/** Same shorthand-or-full hex the row tint accepts. */
const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/**
 * Characters that must never reach a CSS `url(…)` unescaped. A raw quote, paren
 * or backslash can CLOSE the quoted url() and let the remainder of the string be
 * parsed as further declarations — the classic style-attribute escape. Whitespace
 * is refused for the same reason. A genuine URL percent-encodes all of them, so
 * rejecting them outright costs nothing legitimate.
 *
 * `;` is deliberately NOT here: it cannot terminate anything from *inside* a
 * quoted string once the characters above are gone, and every base64 data URL
 * carries one (`data:image/png;base64,…`) — excluding it would reject the whole
 * inline-image case.
 */
const CSS_URL_UNSAFE = /["'()\\\s]/;

/**
 * The inline style for a `background` value, or undefined when it isn't usable.
 *
 * Accepts a hex colour (`#0f172a`, `#fff`) or an image source under the same
 * §6.0 rules an `icon` uses — absolute `http(s)`, a base64 `data:image/…`, or a
 * root-relative path. An image is cover-fitted and centred, so it behaves like a
 * backdrop rather than a tiled texture.
 */
export function backgroundStyle(
	background: string | null | undefined,
): Record<string, string> | undefined {
	if (!background || typeof background !== "string") return undefined;

	if (HEX_COLOR.test(background)) {
		return { backgroundColor: background };
	}

	const src = iconImageSrc(background);
	if (!src || CSS_URL_UNSAFE.test(src)) return undefined;

	return {
		backgroundImage: `url("${src}")`,
		backgroundSize: "cover",
		backgroundPosition: "center",
		backgroundRepeat: "no-repeat",
	};
}
