import { useDynamicUi } from "../context";

// Singleton loader for the Google Maps JavaScript API. The key reaches the
// library through the injected `config.googleMapsApiKey` service — the Nuxt layer
// sources it from NUXT_PUBLIC_GOOGLE_MAPS_API_KEY. The script is injected once
// and shared by every map component (picker + tracker), so we never load it
// twice. Resolves with the `google.maps` namespace, or rejects when no key is
// configured / the script fails (callers render a "map unavailable" placeholder
// in that case).
//
// Call from a component `setup()`: it injects the dynamic-ui context.
let loadPromise: Promise<any> | null = null;

export function useGoogleMaps() {
  const key = useDynamicUi().config.googleMapsApiKey ?? "";

  const isConfigured = () => !!key;

  function load(): Promise<any> {
    if (import.meta.server) return Promise.reject(new Error("maps: server"));
    if (!key) return Promise.reject(new Error("maps: no api key"));
    if ((window as any).google?.maps) return Promise.resolve((window as any).google.maps);
    if (loadPromise) return loadPromise;

    loadPromise = new Promise((resolve, reject) => {
      // Reuse an in-flight tag if one already exists (HMR / double mount).
      const existing = document.getElementById("google-maps-js") as HTMLScriptElement | null;
      const onReady = () => {
        if ((window as any).google?.maps) resolve((window as any).google.maps);
        else reject(new Error("maps: google.maps missing after load"));
      };
      if (existing) {
        existing.addEventListener("load", onReady);
        existing.addEventListener("error", () => reject(new Error("maps: script error")));
        return;
      }
      const s = document.createElement("script");
      s.id = "google-maps-js";
      s.async = true;
      s.defer = true;
      // `marker` lib for AdvancedMarkerElement; `places` for address autocomplete.
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
        key,
      )}&libraries=marker,places&loading=async`;
      s.addEventListener("load", onReady);
      s.addEventListener("error", () => {
        loadPromise = null;
        reject(new Error("maps: script error"));
      });
      document.head.appendChild(s);
    });
    return loadPromise;
  }

  return { load, isConfigured };
}

// Parse the configured "lat,lng" default centre into a {lat,lng} literal.
export function parseLatLng(
  value: string | null | undefined,
  fallback = { lat: 33.5138, lng: 36.2765 },
): { lat: number; lng: number } {
  if (!value) return fallback;
  const [lat, lng] = String(value)
    .split(",")
    .map((n) => Number(n.trim()));
  if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  return fallback;
}
