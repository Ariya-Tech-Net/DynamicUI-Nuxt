<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { MapPinned } from "lucide-vue-next";
import { useGoogleMaps, parseLatLng } from "../../composables/useGoogleMaps";
import { useDynamicUi } from "../../context";

// Read-only tracking map: shows the store, the delivery destination, and a live
// (moving) driver pin. Used on the customer track screen, the driver order
// screen, and the admin order/dispatch view. `driver` updates in real time from
// the Reverb `driver.location` event (or polling) — the marker animates to it.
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
const { load, isConfigured } = useGoogleMaps();

const mapEl = ref<HTMLElement | null>(null);
const failed = ref(false);

let maps: any = null;
let map: any = null;
let storeMarker: any = null;
let destMarker: any = null;
let driverMarker: any = null;
let routeLine: any = null;

const valid = (p: Pt): p is { lat: number; lng: number } =>
  !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng);

function fit() {
  const pts = [props.store, props.destination, props.driver].filter(valid) as {
    lat: number;
    lng: number;
  }[];
  if (!pts.length || !map) return;
  if (pts.length === 1) {
    map.setCenter(pts[0]);
    map.setZoom(props.zoom);
    return;
  }
  const b = new maps.LatLngBounds();
  pts.forEach((p) => b.extend(p));
  map.fitBounds(b, 64);
}

function pin(color: string, glyph: string) {
  return {
    path: "M12 0C7 0 3 4 3 9c0 6.6 9 15 9 15s9-8.4 9-15c0-5-4-9-9-9z",
    fillColor: color,
    fillOpacity: 1,
    strokeColor: "#ffffff",
    strokeWeight: 2,
    scale: 1.6,
    anchor: new maps.Point(12, 24),
    labelOrigin: new maps.Point(12, 9),
  };
}

function render() {
  if (!map) return;
  // Store
  if (valid(props.store)) {
    if (!storeMarker)
      storeMarker = new maps.Marker({
        map,
        position: props.store,
        icon: pin("#059669", "S"),
        label: { text: "🏪", fontSize: "12px" },
        title: "Store",
      });
    else storeMarker.setPosition(props.store);
  }
  // Destination
  if (valid(props.destination)) {
    if (!destMarker)
      destMarker = new maps.Marker({
        map,
        position: props.destination,
        icon: pin("#ef4444", "H"),
        label: { text: "📍", fontSize: "12px" },
        title: "Destination",
      });
    else destMarker.setPosition(props.destination);
  }
  // Driver (moving)
  if (valid(props.driver)) {
    if (!driverMarker)
      driverMarker = new maps.Marker({
        map,
        position: props.driver,
        icon: {
          path: maps.SymbolPath.CIRCLE,
          scale: 9,
          fillColor: "#2563eb",
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 3,
        },
        zIndex: 999,
        title: "Driver",
      });
    else driverMarker.setPosition(props.driver);

    // Draw the live leg from driver → destination.
    const dest = valid(props.destination) ? props.destination : props.store;
    if (valid(dest)) {
      const path = [props.driver, dest];
      if (!routeLine)
        routeLine = new maps.Polyline({
          map,
          path,
          strokeColor: "#2563eb",
          strokeOpacity: 0.7,
          strokeWeight: 4,
        });
      else routeLine.setPath(path);
    }
  }
}

onMounted(async () => {
  if (!isConfigured()) {
    failed.value = true;
    return;
  }
  try {
    maps = await load();
  } catch {
    failed.value = true;
    return;
  }
  map = new maps.Map(mapEl.value, {
    center: valid(props.store) ? props.store : parseLatLng(cfg.mapQuery),
    zoom: props.zoom,
    disableDefaultUI: true,
    zoomControl: true,
    gestureHandling: "greedy",
    clickableIcons: false,
  });
  render();
  fit();
});

// Re-render markers whenever any point changes; refit when store/destination
// move (not on every driver tick, which would keep zooming the map out).
watch(
  () => [props.store, props.destination, props.driver],
  () => render(),
  { deep: true },
);
watch(
  () => [props.store, props.destination],
  () => fit(),
  { deep: true },
);
</script>

<template>
  <div class="w-full overflow-hidden rounded-2xl border border-gray-200 dark:border-white/10" :style="{ height }">
    <div v-if="!failed" ref="mapEl" class="h-full w-full" />
    <div
      v-else
      class="flex h-full w-full flex-col items-center justify-center gap-2 bg-gray-50 p-6 text-center text-gray-400 dark:bg-gray-900">
      <MapPinned class="h-8 w-8 opacity-60" />
      <p class="text-sm">{{ $t("address.map_unavailable") }}</p>
    </div>
  </div>
</template>
