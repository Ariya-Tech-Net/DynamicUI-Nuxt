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
  <!-- Laid out like every other field: the label ABOVE (`ui-label mb-1`, as
       BaseInput), then a box exactly the theme's input height (--dui-field-h) holding
       the switch, then the hint under it, as under a text input. Side by side in a form
       grid, labels line up with labels and boxes with boxes. The label used to sit
       INSIDE the box, which made the box taller than its neighbours and left its
       top edge level with their labels instead. The whole box is the hit area. -->
  <div class="ui-field">
    <label
      v-if="label"
      :id="labelId"
      class="ui-label mb-1">
      {{ label }}
      <span
        v-if="required"
        class="text-red-500">*</span>
    </label>
    <div
      class="ui-field-box dui-switch-row"
      :class="[error ? 'ui-input--error' : '', disabled || readonly ? 'dui-switch-row--disabled' : '']"
      @click="onRowClick">
      <Toggle
        v-model="value"
        class="brand-toggle shrink-0"
        :disabled="disabled"
        :readonly="readonly"
        :labelledby="label ? labelId : undefined" />
    </div>

    <p
      v-if="helper && !error"
      class="ui-helper mt-1">
      {{ helper }}
    </p>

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
