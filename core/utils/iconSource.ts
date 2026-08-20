// Every schema `icon` carries EITHER a Lucide icon name OR an image URL
// (NUXT_INTEGRATION.md §6.0) — that's what lets a page show an uploaded category
// icon or a tenant's logo where a generic glyph would otherwise go. The backend
// types these fields `LucideIcons|string|null` and emits whichever it was given,
// so the RENDERER has to decide by the shape of the value.
//
// The payload is JSON a client can put anything into, so this decides what it
// accepts rather than trusting the string: anything that is neither a real image
// source nor a Lucide-shaped name resolves to null and renders nothing.
//
// This is the ONE implementation of that rule. `LucideIcon` dispatches on it, and
// callers that need to know which branch will render — e.g. a show header giving
// an image the full avatar slot but a glyph a tinted box — ask here rather than
// re-deriving it and drifting.

/**
 * The `<img src>` for an icon value, or null when it isn't an image source.
 *
 * Accepts absolute `http(s)`, a base64 `data:image/…`, and a root-relative path.
 * The `\/(?!\/)` is load-bearing: it admits `/img/logo.svg` but rejects the
 * protocol-relative `//evil.host/x.png`, which starts with `/` yet quietly leaves
 * the origin. §6.0 calls that case out by name, alongside `javascript:`.
 */
export function iconImageSrc(icon: string | null | undefined): string | null {
	if (!icon || typeof icon !== "string") return null;
	if (/^https?:\/\//i.test(icon)) return icon;
	if (/^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=\s]+$/i.test(icon)) return icon;
	if (/^\/(?!\/)/.test(icon)) return icon;
	return null;
}

/**
 * The Lucide name for an icon value, or null when it isn't one. Lucide exports are
 * PascalCase identifiers (`User`, `ShoppingCart`); an image source is never one.
 */
export function iconLucideName(icon: string | null | undefined): string | null {
	if (!icon || typeof icon !== "string") return null;
	if (iconImageSrc(icon)) return null;
	return /^[A-Z][A-Za-z0-9]*$/.test(icon) ? icon : null;
}
