// Singleton loader for Leaflet + OpenStreetMap — the FREE map fallback used when
// no Google Maps API key is configured (see useGoogleMaps). Leaflet needs no key
// and OSM tiles are free, so this is always available in the browser. The library
// (JS + CSS) is injected once from the unpkg CDN and shared by every free-map
// component, mirroring how useGoogleMaps injects the Google script. Resolves with
// the global `L` namespace, or rejects on the server / if the CDN fails to load.
let loadPromise: Promise<any> | null = null;

const LEAFLET_VERSION = "1.9.4";
const BASE = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist`;

export function useLeaflet() {
  // No API key required — OpenStreetMap tiles are free to use.
  const isConfigured = () => true;

  function load(): Promise<any> {
    if (import.meta.server) return Promise.reject(new Error("leaflet: server"));
    if ((window as any).L) return Promise.resolve((window as any).L);
    if (loadPromise) return loadPromise;

    loadPromise = new Promise((resolve, reject) => {
      // Stylesheet (controls/tiles position wrongly without it). Injected once.
      if (!document.getElementById("leaflet-css")) {
        const link = document.createElement("link");
        link.id = "leaflet-css";
        link.rel = "stylesheet";
        link.href = `${BASE}/leaflet.css`;
        document.head.appendChild(link);
      }

      const onReady = () => {
        if ((window as any).L) resolve((window as any).L);
        else reject(new Error("leaflet: L missing after load"));
      };

      // Reuse an in-flight tag if one already exists (HMR / double mount).
      const existing = document.getElementById("leaflet-js") as HTMLScriptElement | null;
      if (existing) {
        existing.addEventListener("load", onReady);
        existing.addEventListener("error", () => reject(new Error("leaflet: script error")));
        return;
      }

      const s = document.createElement("script");
      s.id = "leaflet-js";
      s.async = true;
      s.defer = true;
      s.src = `${BASE}/leaflet.js`;
      s.addEventListener("load", onReady);
      s.addEventListener("error", () => {
        loadPromise = null;
        reject(new Error("leaflet: script error"));
      });
      document.head.appendChild(s);
    });
    return loadPromise;
  }

  return { load, isConfigured };
}
