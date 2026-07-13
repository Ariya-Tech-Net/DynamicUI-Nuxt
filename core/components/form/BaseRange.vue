<script setup lang="ts">
import { computed } from "vue";

// A slider (type: "range"). Submits a plain number.
//
// `accent-primary` is what colours the native track/thumb, so the control follows
// the brand automatically — no custom thumb CSS, and it stays correct in dark mode
// and RTL because the browser owns the widget.
const props = withDefaults(
	defineProps<{
		modelValue?: number | string | null;
		min?: number;
		max?: number;
		step?: number;
		unit?: string;
		label?: string;
		required?: boolean;
		disabled?: boolean;
		error?: string;
		helper?: string;
	}>(),
	{ min: 0, max: 100, step: 1 },
);

const emit = defineEmits<{ "update:modelValue": [value: number] }>();

// An unset range still has to put the thumb somewhere; `min` is the honest place
// for it (a bare 0 would sit off the track on a 10..20 range).
const current = computed(() => {
	const n = Number(props.modelValue);
	return Number.isFinite(n) ? n : props.min;
});

const onInput = (event: Event) => {
	emit("update:modelValue", Number((event.target as HTMLInputElement).value));
};
</script>

<template>
  <div>
    <div class="mb-1.5 flex items-center justify-between gap-2">
      <label
        v-if="label"
        class="block text-sm font-medium text-gray-700 dark:text-gray-200">
        {{ label }}
        <span
          v-if="required"
          class="text-red-500">*</span>
      </label>
      <span class="text-sm font-semibold tabular-nums text-primary">
        {{ current }}<span
          v-if="unit"
          class="ms-0.5 text-xs text-gray-400">{{ unit }}</span>
      </span>
    </div>

    <input
      type="range"
      class="h-2 w-full cursor-pointer appearance-none rounded-full bg-gray-200 accent-primary disabled:cursor-not-allowed disabled:opacity-60 dark:bg-gray-700"
      :value="current"
      :min="min"
      :max="max"
      :step="step"
      :disabled="disabled"
      @input="onInput">

    <div class="mt-1 flex justify-between text-xs tabular-nums text-gray-400">
      <span>{{ min }}{{ unit }}</span>
      <span>{{ max }}{{ unit }}</span>
    </div>

    <p
      v-if="helper && !error"
      class="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
      {{ helper }}
    </p>
    <p
      v-if="error"
      class="mt-1.5 text-xs text-red-500">
      {{ error }}
    </p>
  </div>
</template>
