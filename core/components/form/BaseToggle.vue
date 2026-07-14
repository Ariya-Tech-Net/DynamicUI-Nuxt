<script setup>
import { ref, watch } from 'vue'
import Toggle from '@vueform/toggle'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  label: {
    type: String,
    default: '',
  },
  required: {
    type: Boolean,
    default: false,
  },
  error: {
    type: String,
    default: '',
  },
  helper: {
    type: String,
    default: '',
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  readonly: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue'])

const value = ref(props.modelValue)

watch(value, (newVal) => {
  emit('update:modelValue', newVal)
})

watch(() => props.modelValue, (newVal) => {
  if (newVal !== value.value) value.value = newVal
})
</script>

<template>
  <div class="space-y-1.5 mb-4">
    <label
      v-if="label"
      class="block text-center text-sm font-medium text-gray-700 dark:text-gray-200">
      {{ label }}
      <span
        v-if="required"
        class="text-red-500">*</span>
    </label>

    <!-- Aligned to the START of its cell (like every other input's box) and centred
         VERTICALLY. Horizontally centring it looked deliberate in isolation but broke
         the column: the switch drifted away from its own label and from the left edge
         the text inputs beside it all share. -->
    <div class="flex min-h-[2.75rem] items-center justify-start">
      <Toggle
        v-model="value"
        class="brand-toggle"
        :disabled="disabled"
        :readonly="readonly" />
    </div>

    <p
      v-if="error"
      class="text-sm text-red-600 dark:text-red-400">
      {{ error }}
    </p>
    <p
      v-else-if="helper"
      class="text-sm text-gray-500 dark:text-gray-400">
      {{ helper }}
    </p>
  </div>
</template>

<style src="@vueform/toggle/themes/default.css"></style>

<!-- Recolour @vueform/toggle straight from the Tailwind theme (colors.primary),
     so the toggle always tracks the brand colour without a hardcoded hex. -->
<style scoped>
.brand-toggle {
  --toggle-bg-on: theme('colors.primary.DEFAULT');
  --toggle-border-on: theme('colors.primary.DEFAULT');
  --toggle-ring-color: theme('colors.primary.DEFAULT / 25%');
  --toggle-ring-width: 3px;
}
</style>
