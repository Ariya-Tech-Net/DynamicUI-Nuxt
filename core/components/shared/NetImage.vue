<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from "vue";
import { ImageOff } from "lucide-vue-next";

// An <img> with a shimmer while it downloads and a quiet placeholder when there is
// no src or the file fails — the twin of the Flutter package's `NetImage` (§18.1).
// Fill-parent by design: the PARENT owns the box (aspect ratio, height, rounding).
//
// Two traps avoided (found in Otlub's SkeletonImg, which this replaces):
//  1. The image is hidden with OPACITY, never display:none — a lazy image with no
//     rendered box never intersects the viewport, so `load` never fires.
//  2. `load` can fire before hydration attaches the listener (SSR markup or a cache
//     hit), so onMounted settles the state from `complete`/`naturalWidth`.
const props = withDefaults(
	defineProps<{
		src?: string | null;
		alt?: string;
		/** `cover` for photos; `contain` for artwork whose meaning is in the pixels. */
		fit?: "cover" | "contain";
		imgClass?: string;
	}>(),
	{ src: null, alt: "", fit: "cover", imgClass: "" },
);

const el = ref<HTMLImageElement | null>(null);
const loaded = ref(false);
const failed = ref(false);

const settle = () => {
	const img = el.value;
	if (!img || !img.complete) return;
	if (img.naturalWidth > 0) loaded.value = true;
	else failed.value = true;
};
onMounted(settle);
watch(
	() => props.src,
	async () => {
		loaded.value = false;
		failed.value = false;
		await nextTick();
		settle();
	},
);
</script>

<template>
  <div class="relative h-full w-full overflow-hidden">
    <img
      v-if="src && !failed"
      ref="el"
      :src="src"
      :alt="alt"
      loading="lazy"
      class="h-full w-full transition-opacity duration-300"
      :class="[fit === 'contain' ? 'object-contain' : 'object-cover', imgClass, loaded ? 'opacity-100' : 'opacity-0']"
      @load="loaded = true"
      @error="failed = true">
    <div
      v-if="src && !failed && !loaded"
      class="absolute inset-0 animate-pulse bg-gray-200 dark:bg-gray-800" />
    <slot
      v-if="!src || failed"
      name="fallback">
      <div class="flex h-full w-full items-center justify-center bg-gray-100 text-gray-300 dark:bg-gray-800 dark:text-gray-600">
        <ImageOff class="h-1/3 max-h-10 w-1/3 max-w-10" />
      </div>
    </slot>
  </div>
</template>
