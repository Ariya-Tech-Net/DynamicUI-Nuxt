/**
 * The package's public API is versioned by path (NUXT_INTEGRATION.md §19):
 * `/api/platform` is served as `/api/v1/platform`.
 *
 * Hosts configure FULL urls (`platformUrl`, `pageResolveUrl`). This pins them to
 * `version`: an unversioned `…/api/<x>` gains the version after `/api`, and a
 * url that already names one (`/api/v2/…`) is left exactly as written — the
 * host's explicit choice wins. Empty in, empty out (unset stays "no request").
 */
export function versionedApiUrl(url: string, version?: string | null): string {
  if (!url || !version) return url;
  if (!/^v\d+$/.test(version)) return url;

  return url.replace(/(^|[^/:]\/|^https?:\/\/[^/]+\/|^\/)api\/(?!v\d+(\/|$))/, (m) => `${m}${version}/`);
}
