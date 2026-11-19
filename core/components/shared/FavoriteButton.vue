<script setup lang="ts">
import { ref, watch } from "vue";
import { Heart } from "lucide-vue-next";
import { useDynamicUi } from "../../context";

// A heart toggle (§18.3). With `toggleUrl` it is optimistic: flips, POSTs `{value}`,
// and flips back on failure. Without it the parent owns the state (`toggle` event).
// `signInRequired` emits `signIn` instead of toggling.
const props = withDefaults(
	defineProps<{ active: boolean; toggleUrl?: string | null; signInRequired?: boolean; size?: string }>(),
	{ toggleUrl: null, signInRequired: false, size: "h-9 w-9" },
);
const emit = defineEmits<{ toggle: [value: boolean]; signIn: [] }>();
const { tr: t, http, notify } = useDynamicUi();

const on = ref(props.active);
watch(() => props.active, (v) => (on.value = v));

async function click(e: Event) {
	// Cards often wrap this in a link — a heart tap must not navigate.
	e.preventDefault();
	e.stopPropagation();
	if (props.signInRequired) return emit("signIn");
	const next = !on.value;
	on.value = next;
	emit("toggle", next);
	if (!props.toggleUrl) return;
	try {
		await http(props.toggleUrl, { method: "POST", body: { value: next } });
	} catch (err: any) {
		on.value = !next;
		emit("toggle", !next);
		notify.error(err?.data?.message ?? t("ui.error"));
	}
}
</script>

<template>
  <button
    type="button"
    class="flex items-center justify-center rounded-full bg-white/90 text-gray-500 shadow-sm ring-1 ring-black/5 backdrop-blur transition hover:text-red-500 active:scale-90 dark:bg-gray-900/80 dark:text-gray-300 dark:ring-white/10"
    :class="[size, on ? '!text-primary' : '']"
    :aria-label="t(on ? 'favorites.remove' : 'favorites.add')"
    :aria-pressed="on"
    @click="click">
    <Heart
      class="h-[55%] w-[55%] transition"
      :class="on ? 'fill-current' : ''" />
  </button>
</template>
