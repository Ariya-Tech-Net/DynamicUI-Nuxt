/**
 * A date in the given BCP-47 locale (the host's active language — `config.locale`).
 * Without one this was the RUNTIME's locale: Node's on the server and the browser's on
 * the client, so an Arabic portal showed `10/3/2026` and SSR could disagree with the
 * hydrated client on the same cell.
 */
export function formatDate(dateString: string, locale?: string) {
    return new Date(dateString).toLocaleDateString(locale || undefined);
}