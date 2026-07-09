<script setup lang="ts">
import { computed } from "vue";
import { useGoogleMaps } from "../../composables/useGoogleMaps";
import MapPicker from "../map/MapPicker.vue";
import MapPickerFree from "../map/MapPickerFree.vue";

// Dynamic-form widget for a `type: "map"` field (NUXT_INTEGRATION.md §2.3). Shows
// one location picker — the Google MapPicker when an API key is configured,
// otherwise the keyless Leaflet/OpenStreetMap MapPickerFree — and v-models the
// chosen `{ lat, lng }`. The parent (DynamicFormInput) maps that point onto the
// two scalar form keys (latField / lngField); this component only deals in points.
const props = withDefaults(
  defineProps<{
    modelValue?: { lat: number; lng: number } | null;
    label?: string;
    required?: boolean;
    disabled?: boolean;
    zoom?: number;
    defaultCenter?: { lat: number; lng: number };
    error?: string;
    helper?: string;
  }>(),
  { modelValue: null, zoom: 13 },
);
const emit = defineEmits<{
  "update:modelValue": [value: { lat: number; lng: number }];
}>();

// Center on the current value, else the field's defaultCenter; the picker itself
// falls back to the host's configured map centre when both are absent.
const point = computed(() => props.modelValue ?? props.defaultCenter ?? null);
const mapsEnabled = useGoogleMaps().isConfigured();

const onPick = (v: { lat: number; lng: number }) => emit("update:modelValue", v);
</script>

<template>
  <div>
    <label
      v-if="label"
      class="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">
      {{ label }}
      <span
        v-if="required"
        class="text-red-500">*</span>
    </label>
    <MapPicker
      v-if="mapsEnabled"
      :model-value="point"
      :zoom="zoom"
      height="280px"
      @update:model-value="onPick" />
    <MapPickerFree
      v-else
      :model-value="point"
      :zoom="zoom"
      height="280px"
      @update:model-value="onPick" />
    <p
      v-if="helper && !error"
      class="mt-1 text-xs text-gray-500 dark:text-gray-400">
      {{ helper }}
    </p>
    <p
      v-if="error"
      class="mt-1 text-xs text-red-500">
      {{ error }}
    </p>
  </div>
</template>
