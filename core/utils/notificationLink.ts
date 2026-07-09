// Resolve a notification's click target. Notifications carry their deep-link
// under `data.link` (some payloads also expose it at the top level) as an
// ABSOLUTE url, e.g. "http://admin.otlub.test:3000/orders/21/show". When it
// points at the current host we return a same-origin SPA path ("/orders/21/show")
// so navigateTo() does a client-side route change; a different host is returned
// untouched so the caller can open it in a new tab.

// Resolve any absolute (or relative) deep-link to a click target: a same-origin
// URL collapses to an SPA path so navigateTo() does a client-side route change;
// a foreign host is returned untouched for opening in a new tab. Shared by
// notifications and order-item deep-links.
export function resolveDeepLink(raw: unknown): string | null {
  if (!raw || typeof raw !== "string") return null;
  if (typeof window === "undefined") return raw;
  try {
    const url = new URL(raw, window.location.origin);
    return url.host === window.location.host
      ? url.pathname + url.search + url.hash
      : raw;
  } catch {
    return raw;
  }
}

export function notificationLink(n: any): string | null {
  return resolveDeepLink(
    n?.data?.link ?? n?.data?.url ?? n?.link ?? n?.url ?? n?.deeplink ?? null,
  );
}

// True when the (resolved) href targets a different origin → open in a new tab
// instead of SPA-navigating. A relative path is always internal.
export function isExternalNotificationLink(href: string): boolean {
  if (!/^https?:\/\//i.test(href)) return false;
  if (typeof window === "undefined") return true;
  try {
    return new URL(href).host !== window.location.host;
  } catch {
    return false;
  }
}
