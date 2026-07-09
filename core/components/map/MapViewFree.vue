<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { MapPinned } from "lucide-vue-next";
import { useLeaflet } from "../../composables/useLeaflet";
import { parseLatLng } from "../../composables/useGoogleMaps";
import { useDynamicUi } from "../../context";

// FREE drop-in for <MapView> (Leaflet + OpenStreetMap): a read-only tracking map
// with store / destination / live driver pins and a driver→destination line. Same
// props as MapView, so the two are interchangeable (see MapTracker, which selects
// between them based on whether a Google Maps key is configured).
type Pt = { lat: number; lng: number } | null | undefined;
const props = withDefaults(
  defineProps<{
    store?: Pt;
    destination?: Pt;
    driver?: Pt;
    height?: string;
    zoom?: number;
  }>(),
  { height: "340px", zoom: 13 },
);

const cfg = useDynamicUi().config;
const { load } = useLeaflet();

const mapEl = ref<HTMLElement | null>(null);
const failed = ref(false);

let L: any = null;
let map: any = null;
let storeMarker: any = null;
let destMarker: any = null;
let driverMarker: any = null;
let routeLine: any = null;

const valid = (p: Pt): p is { lat: number; lng: number } =>
  !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng);

// White-cored teardrop pin in a given colour (store = green, destination = red).
function pinDiv(color: string) {
  return L.divIcon({
    className: "",
    html: `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 24 24" fill="${color}" stroke="#ffffff" stroke-width="1.5" stroke-linejoin="round"><path d="M20 10c0 4.4-8 12-8 12s-8-7.6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3" fill="#ffffff" stroke="none"/></svg>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
  });
}
// Solid blue dot for the moving driver.
function driverDiv() {
  return L.divIcon({
    className: "",
    html: `<div style="width:18px;height:18px;border-radius:9999px;background:#2563eb;border:3px solid #ffffff;box-shadow:0 0 0 1px rgba(0,0,0,.25)"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function fit() {
  const pts = [props.store, props.destination, props.driver].filter(valid) as {
    lat: number;
    lng: number;
  }[];
  if (!pts.length || !map) return;
  if (pts.length === 1) {
    map.setView([pts[0].lat, pts[0].lng], props.zoom);
    return;
  }
  map.fitBounds(
    L.latLngBounds(pts.map((p) => [p.lat, p.lng])),
    { padding: [48, 48] },
  );
}

function render() {
  if (!map || !L) return;
  // Store
  if (valid(props.store)) {
    const pos: [number, number] = [props.store.lat, props.store.lng];
    if (!storeMarker) storeMarker = L.marker(pos, { icon: pinDiv("#059669") }).addTo(map);
    else storeMarker.setLatLng(pos);
  }
  // Destination
  if (valid(props.destination)) {
    const pos: [number, number] = [props.destination.lat, props.destination.lng];
    if (!destMarker) destMarker = L.marker(pos, { icon: pinDiv("#ef4444") }).addTo(map);
    else destMarker.setLatLng(pos);
  }
  // Driver (moving) + the live leg to the destination (or store).
  if (valid(props.driver)) {
    const pos: [number, number] = [props.driver.lat, props.driver.lng];
    if (!driverMarker)
      driverMarker = L.marker(pos, { icon: driverDiv(), zIndexOffset: 1000 }).addTo(map);
    else driverMarker.setLatLng(pos);

    const dest = valid(props.destination) ? props.destination : props.store;
    if (valid(dest)) {
      const path: [number, number][] = [pos, [dest.lat, dest.lng]];
      if (!routeLine)
        routeLine = L.polyline(path, { color: "#2563eb", weight: 4, opacity: 0.7 }).addTo(map);
      else routeLine.setLatLngs(path);
    }
  }
}

onMounted(async () => {
  try {
    L = await load();
  } catch {
    failed.value = true;
    return;
  }
  if (!mapEl.value) return;

  const c = valid(props.store) ? props.store : parseLatLng(cfg.mapQuery);
  map = L.map(mapEl.value, { zoomControl: true, attributionControl: false }).setView(
    [c.lat, c.lng],
    props.zoom,
  );
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
  }).addTo(map);
  render();
  fit();
});

// Re-render markers on any point change; refit only when store/destination move
// (not on every driver tick, which would keep zooming the map out).
watch(() => [props.store, props.destination, props.driver], () => render(), { deep: true });
watch(() => [props.store, props.destination], () => fit(), { deep: true });

onBeforeUnmount(() => {
  if (map) map.remove();
});
</script>

<template>
  <!-- `relative z-0` confines Leaflet's panes/controls (z-index up to 1000) to a
       stacking context below the sticky header, so the map can't paint over the
       navbar on scroll. -->
  <div
    class="relative z-0 w-full overflow-hidden rounded-2xl border border-gray-200 dark:border-white/10"
    :style="{ height }">
    <div
      v-if="!failed"
      ref="mapEl"
      class="h-full w-full" />
    <div
      v-else
      class="flex h-full w-full flex-col items-center justify-center gap-2 bg-gray-50 p-6 text-center text-gray-400 dark:bg-gray-900">
      <MapPinned class="h-8 w-8 opacity-60" />
      <p class="text-sm">{{ $t("address.map_unavailable") }}</p>
    </div>
  </div>
</template>
