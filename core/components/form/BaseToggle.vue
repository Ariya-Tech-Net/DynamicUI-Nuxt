<script setup>
import { ref, watch, useId } from 'vue'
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

const labelId = `dui-switch-${useId()}`

// The whole row is the hit area, like a native <label> — but the switch is not a
// native input, so the row flips it by hand, leaving clicks ON the switch to it.
const onRowClick = (event) => {
  if (props.disabled || props.readonly) return
  if (event.target.closest?.('.toggle-container')) return
  value.value = !value.value
}
</script>

<template>
  <!-- One row instead of a label floating over a lonely switch: the label (and its
       hint) on the start side, the switch on the end, inside the theme's field box.
       `h-full justify-end` drops the row to the bottom of its grid cell, so beside a
       text input or a file drop box its bottom edge lines up with that field's box.
       No bottom margin: the grid gap spaces it, and a margin here lifted the row
       16px above its neighbour's bottom edge. -->
  <div class="flex h-full flex-col justify-end">
    <div
      class="ui-field-box dui-switch-row"
      :class="[error ? 'ui-input--error' : '', disabled || readonly ? 'dui-switch-row--disabled' : '']"
      @click="onRowClick">
      <span class="min-w-0 flex-1 text-start">
        <span
          v-if="label"
          :id="labelId"
          class="ui-label">
          {{ label }}
          <span
            v-if="required"
            class="text-red-500">*</span>
        </span>
        <span
          v-if="helper && !error"
          class="ui-helper mt-0.5 block">
          {{ helper }}
        </span>
      </span>
      <Toggle
        v-model="value"
        class="brand-toggle shrink-0"
        :disabled="disabled"
        :readonly="readonly"
        :labelledby="label ? labelId : undefined" />
    </div>

    <p
      v-if="error"
      class="ui-error-text mt-1">
      {{ error }}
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
