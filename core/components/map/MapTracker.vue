<script setup lang="ts">
import { useGoogleMaps } from "../../composables/useGoogleMaps";
import MapView from "./MapView.vue";
import MapViewFree from "./MapViewFree.vue";

// Read-only tracking map that auto-selects the backend: the Google Maps <MapView>
// when an API key is configured, otherwise the free Leaflet/OSM <MapViewFree>.
// Same props as both, so it's a drop-in for either — use this everywhere a live
// store/driver/destination map is shown so maps work with or without a Google key.
type Pt = { lat: number; lng: number } | null | undefined;
withDefaults(
  defineProps<{
    store?: Pt;
    destination?: Pt;
    driver?: Pt;
    height?: string;
    zoom?: number;
  }>(),
  { height: "340px", zoom: 13 },
);

const mapsEnabled = useGoogleMaps().isConfigured();
</script>

<template>
  <MapView
    v-if="mapsEnabled"
    :store="store"
    :destination="destination"
    :driver="driver"
    :height="height"
    :zoom="zoom" />
  <MapViewFree
    v-else
    :store="store"
    :destination="destination"
    :driver="driver"
    :height="height"
    :zoom="zoom" />
</template>
