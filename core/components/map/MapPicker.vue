<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { LocateFixed, MapPinned, Search } from "lucide-vue-next";
import { useGoogleMaps, parseLatLng } from "../../composables/useGoogleMaps";
import { useDynamicUi } from "../../context";

// Draggable map marker → emits the picked coordinates. Used by the address modal
// and the saved-address form. v-model is `{ lat, lng } | null`. The user can drag
// the pin, click the map, search a place, or tap "use my location".
const props = withDefaults(
  defineProps<{
    modelValue?: { lat: number; lng: number } | null;
    height?: string;
    zoom?: number;
  }>(),
  { modelValue: null, height: "320px", zoom: 15 },
);
const emit = defineEmits<{
  (e: "update:modelValue", v: { lat: number; lng: number }): void;
}>();

const cfg = useDynamicUi().config;
const { load, isConfigured } = useGoogleMaps();

const mapEl = ref<HTMLElement | null>(null);
const searchEl = ref<HTMLInputElement | null>(null);
const failed = ref(false);
const locating = ref(false);

let map: any = null;
let marker: any = null;
let maps: any = null;

const center = () => props.modelValue ?? parseLatLng(cfg.mapQuery);

function setPosition(lat: number, lng: number, recenter = false) {
  const pos = { lat, lng };
  if (marker) marker.setPosition(pos);
  if (recenter && map) map.panTo(pos);
  emit("update:modelValue", pos);
}

function useMyLocation() {
  if (!navigator.geolocation) return;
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
    center: center(),
    zoom: props.zoom,
    disableDefaultUI: true,
    zoomControl: true,
    gestureHandling: "greedy",
    clickableIcons: false,
  });
  marker = new maps.Marker({
    map,
    position: center(),
    draggable: true,
  });
  // If we opened without a value, seed it with the default centre so the form
  // always has coordinates to save.
  if (!props.modelValue) {
    const c = center();
    emit("update:modelValue", c);
  }
  marker.addListener("dragend", () => {
    const p = marker.getPosition();
    setPosition(p.lat(), p.lng());
  });
  map.addListener("click", (e: any) => {
    setPosition(e.latLng.lat(), e.latLng.lng());
  });

  // Places autocomplete on the search box (best-effort).
  if (maps.places && searchEl.value) {
    const ac = new maps.places.Autocomplete(searchEl.value, {
      fields: ["geometry"],
    });
    ac.bindTo("bounds", map);
    ac.addListener("place_changed", () => {
      const place = ac.getPlace();
      if (place?.geometry?.location) {
        setPosition(
          place.geometry.location.lat(),
          place.geometry.location.lng(),
          true,
        );
        map.setZoom(16);
      }
    });
  }
});

// Keep the marker in sync if the parent changes the value externally.
watch(
  () => props.modelValue,
  (v) => {
    if (v && marker) marker.setPosition(v);
  },
);

onBeforeUnmount(() => {
  if (maps?.event && map) maps.event.clearInstanceListeners(map);
});
</script>

<template>
  <div class="relative w-full overflow-hidden rounded-2xl border border-gray-200 dark:border-white/10" :style="{ height }">
    <template v-if="!failed">
      <!-- Search box -->
      <div class="absolute inset-x-3 top-3 z-10">
        <div class="relative">
          <Search class="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            ref="searchEl"
            type="text"
            :placeholder="$t('address.search_placeholder')"
            class="w-full rounded-xl border border-gray-200 bg-white/95 py-2.5 ps-9 pe-3 text-sm shadow-md outline-none focus:border-primary dark:border-white/10 dark:bg-gray-800/95 dark:text-white" />
        </div>
      </div>
      <div ref="mapEl" class="h-full w-full" />
      <!-- Use my location -->
      <button
        type="button"
        :disabled="locating"
        class="absolute bottom-3 end-3 z-10 flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-sm font-semibold text-primary shadow-md transition hover:bg-primary/5 disabled:opacity-60 dark:bg-gray-800"
        @click="useMyLocation">
        <LocateFixed class="h-4 w-4" :class="locating ? 'animate-spin' : ''" />
        {{ $t("address.use_my_location") }}
      </button>
    </template>

    <!-- Placeholder when maps are unconfigured / failed to load -->
    <div
      v-else
      class="flex h-full w-full flex-col items-center justify-center gap-2 bg-gray-50 p-6 text-center text-gray-400 dark:bg-gray-900">
      <MapPinned class="h-8 w-8 opacity-60" />
      <p class="text-sm">{{ $t("address.map_unavailable") }}</p>
    </div>
  </div>
</template>
