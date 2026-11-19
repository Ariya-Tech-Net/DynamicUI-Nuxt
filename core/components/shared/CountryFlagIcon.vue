<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useDynamicUi } from "../../context";

// A country's flag (§18.4), from `config.countryFlagUrl`; an unknown code, no
// template or a failed file shows a neutral ISO-code chip — plain, never broken.
// An unrecognised `size` falls back to `normal`: an <img> with no size class
// stretches to its container (how a 24px chip once became a full-width banner).
const props = withDefaults(defineProps<{ country?: string | null; size?: "small" | "normal" | "big"; rounded?: boolean }>(), {
	country: null,
	size: "normal",
	rounded: true,
});
const { config } = useDynamicUi();
const code = computed(() => String(props.country ?? "").toUpperCase());
const failed = ref(false);
watch(code, () => (failed.value = false));
const src = computed(() => {
	const tpl = config.countryFlagUrl;
	if (!tpl || !/^[A-Z]{2}$/.test(code.value) || failed.value) return null;
	return tpl.replaceAll("{code}", code.value.toLowerCase()).replaceAll("{CODE}", code.value);
});
const SIZES: Record<string, string> = { small: "h-6 w-9", normal: "h-8 w-12", big: "h-12 w-[4.5rem]" };
const sizeClass = computed(() => SIZES[props.size] ?? SIZES.normal);
</script>

<template>
  <img
    v-if="src"
    :src="src"
    :alt="code"
    :class="[sizeClass, rounded ? 'rounded' : '']"
    class="inline-block object-cover ring-1 ring-black/5"
    loading="lazy"
    draggable="false"
    @error="failed = true">
  <span
    v-else
    :class="[sizeClass, rounded ? 'rounded' : '']"
    class="inline-flex items-center justify-center bg-gray-100 text-[0.65em] font-bold uppercase tracking-wide text-gray-500 ring-1 ring-black/5 dark:bg-white/10 dark:text-gray-300"
    role="img"
    :aria-label="code">{{ code || "?" }}</span>
</template>
