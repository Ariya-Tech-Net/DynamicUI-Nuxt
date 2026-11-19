<script setup lang="ts">
import { computed } from "vue";
import { useDynamicUi } from "../../context";

// A price with an optional struck-through "was" price and a note (§18.3). Same
// rule as the Flutter twin: the old price shows only when it is HIGHER.
const props = withDefaults(
	defineProps<{
		amount: number | string | null;
		currency?: string | null;
		was?: number | string | null;
		note?: string | null;
		decimals?: number | null;
		size?: string;
	}>(),
	{ currency: null, was: null, note: null, decimals: null, size: "text-sm" },
);

const { config } = useDynamicUi();
const fmt = (v: number | string | null) => {
	const n = Number(v);
	if (v == null || v === "" || !Number.isFinite(n)) return "—";
	const d = props.decimals ?? (n % 1 === 0 ? 0 : 2);
	// Latin digits, as everywhere else in the layer.
	const s = new Intl.NumberFormat(`${config.locale ?? "en"}-u-nu-latn`, { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
	return props.currency ? `${s} ${props.currency}` : s;
};
const discounted = computed(() => props.was != null && Number(props.was) > Number(props.amount));
</script>

<template>
  <span class="inline-flex flex-wrap items-baseline gap-x-1.5">
    <span
      class="font-bold"
      :class="[size, discounted ? 'text-primary' : 'text-gray-900 dark:text-white']"
      dir="ltr">{{ fmt(amount) }}</span>
    <span
      v-if="discounted"
      class="text-xs text-gray-400 line-through"
      dir="ltr">{{ fmt(was) }}</span>
    <span
      v-if="note"
      class="text-xs font-semibold text-green-600">{{ note }}</span>
  </span>
</template>
