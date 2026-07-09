<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { LocateFixed, MapPinned, Search } from "lucide-vue-next";
import { useLeaflet } from "../../composables/useLeaflet";
import { parseLatLng } from "../../composables/useGoogleMaps";
import { useDynamicUi } from "../../context";

// FREE drop-in replacement for <MapPicker> (Leaflet + OpenStreetMap), used when
// no Google Maps API key is configured. Same contract: v-model is `{ lat, lng }`
// | null; the user can drag the pin, click the map, search a place (OSM Nominatim
// geocoding), or tap "use my location".
const props = withDefaults(
  defineProps<{
    modelValue?: { lat: number; lng: number } | null;
    height?: string;
    zoom?: number;
    // The OSM/Nominatim search box is hidden by default; opt in with showSearch.
    showSearch?: boolean;
  }>(),
  { modelValue: null, height: "320px", zoom: 15, showSearch: false },
);
const emit = defineEmits<{
  (e: "update:modelValue", v: { lat: number; lng: number }): void;
}>();

const cfg = useDynamicUi().config;
const { load } = useLeaflet();

const mapEl = ref<HTMLElement | null>(null);
const search = ref("");
const failed = ref(false);
const locating = ref(false);
const searching = ref(false);

let L: any = null;
let map: any = null;
let marker: any = null;

const center = () => props.modelValue ?? parseLatLng(cfg.mapQuery);

function setPosition(lat: number, lng: number, recenter = false) {
  if (marker) marker.setLatLng([lat, lng]);
  if (recenter && map) map.panTo([lat, lng]);
  emit("update:modelValue", { lat, lng });
}

function useMyLocation() {
  if (typeof navigator === "undefined" || !navigator.geolocation) return;
  locating.value = true;
  navigator.geolocation.getCurrentPosition(
    (p) => {
      locating.value = false;
      setPosition(p.coords.latitude, p.coords.longitude, true);
    },
    () => {
      locating.value = false;
    },
    { enableHighAccuracy: true, timeout: 10000 },
  );
}

// Geocode the search box via OSM Nominatim (free, no key). Fired on Enter only —
// one request per submit keeps us within Nominatim's usage policy.
async function geocode() {
  const q = search.value.trim();
  if (!q || searching.value) return;
  searching.value = true;
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`,
    );
    const data = await res.json();
    const hit = Array.isArray(data) ? data[0] : null;
    if (hit) {
      setPosition(parseFloat(hit.lat), parseFloat(hit.lon), true);
      if (map) map.setZoom(16);
    }
  } catch {
    // best-effort; leave the pin where it is
  } finally {
    searching.value = false;
  }
}

// Teardrop pin in the Otlub brand colour (white-cored), pointing at its anchor.
function pinIcon() {
  return L.divIcon({
    className: "otlub-pin",
    html: `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 24 24" fill="#F04888" stroke="#ffffff" stroke-width="1.5" stroke-linejoin="round"><path d="M20 10c0 4.4-8 12-8 12s-8-7.6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3" fill="#ffffff" stroke="none"/></svg>`,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
  });
}

onMounted(async () => {
  try {
    L = await load();
  } catch {
    failed.value = true;
    return;
  }
  if (!mapEl.value) return;

  const start = center();
  // Zoom control bottom-left so it clears the search box (top) and the
  // "use my location" button (bottom-right).
  map = L.map(mapEl.value, { zoomControl: false, attributionControl: false }).setView(
    [start.lat, start.lng],
    props.zoom,
  );
  L.control.zoom({ position: "bottomleft" }).addTo(map);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
  }).addTo(map);

  marker = L.marker([start.lat, start.lng], { draggable: true, icon: pinIcon() }).addTo(map);

  // If we opened without a value, seed it with the default centre so the form
  // always has coordinates to save.
  if (!props.modelValue) emit("update:modelValue", start);

  marker.on("dragend", () => {
    const ll = marker.getLatLng();
    setPosition(ll.lat, ll.lng);
  });
  map.on("click", (e: any) => setPosition(e.latlng.lat, e.latlng.lng));
});

// Keep the marker in sync if the parent changes the value externally.
watch(
  () => props.modelValue,
  (v) => {
    if (v && marker) marker.setLatLng([v.lat, v.lng]);
  },
);

onBeforeUnmount(() => {
  if (map) map.remove();
});
</script>

<template>
  <!-- `z-0` makes this a stacking context so Leaflet's controls (z-index up to
       1000) stay confined below the sticky header instead of overlapping it. -->
  <div class="relative z-0 w-full overflow-hidden rounded-2xl border border-gray-200 dark:border-white/10" :style="{ height }">
    <template v-if="!failed">
      <!-- Search box (OSM geocoding on Enter) — hidden unless showSearch -->
      <div
        v-if="showSearch"
        class="absolute inset-x-3 top-3 z-[400]">
        <div class="relative">
          <Search class="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            v-model="search"
            type="text"
            :placeholder="$t('address.search_placeholder')"
            class="w-full rounded-xl border border-gray-200 bg-white/95 py-2.5 ps-9 pe-3 text-sm shadow-md outline-none focus:border-primary dark:border-white/10 dark:bg-gray-800/95 dark:text-white"
            @keyup.enter="geocode" />
        </div>
      </div>
      <div ref="mapEl" class="h-full w-full" />
      <!-- Use my location -->
      <button
        type="button"
        :disabled="locating"
        class="absolute bottom-3 end-3 z-[400] flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-sm font-semibold text-primary shadow-md transition hover:bg-primary/5 disabled:opacity-60 dark:bg-gray-800"
        @click="useMyLocation">
        <LocateFixed class="h-4 w-4" :class="locating ? 'animate-spin' : ''" />
        {{ $t("address.use_my_location") }}
      </button>
    </template>

    <!-- Placeholder when Leaflet fails to load (offline / CDN blocked) -->
    <div
      v-else
      class="flex h-full w-full flex-col items-center justify-center gap-2 bg-gray-50 p-6 text-center text-gray-400 dark:bg-gray-900">
      <MapPinned class="h-8 w-8 opacity-60" />
      <p class="text-sm">{{ $t("address.map_unavailable") }}</p>
    </div>
  </div>
</template>
