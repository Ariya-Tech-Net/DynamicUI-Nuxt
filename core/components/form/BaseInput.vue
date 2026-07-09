<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { Eye, EyeOff } from 'lucide-vue-next'

interface Props {
	modelValue?: string | number
	// `textAria` is the API's spelling of a multi-line field — treated as textarea.
	type?: 'text' | 'email' | 'password' | 'tel' | 'url' | 'number' | 'textarea' | 'textAria' | 'string' | 'date' | 'datetime-local' | 'time' | 'month' | 'week'
	placeholder?: string
	required?: boolean
	disabled?: boolean
	readonly?: boolean
	step?: string | number
	rows?: number
	label?: string
	error?: string
	helper?: string
	options?: Array<{}> | [];
}

const props = withDefaults(defineProps<Props>(), {
	type: 'text',
	required: false,
	disabled: false,
	readonly: false,
	rows: 3
})
const errorMessageRef = ref(props.error as string)
const emit = defineEmits<{
	'update:modelValue': [value: string | number],
	'searchUpdated': [query: string]
}>()

watch(() => props.error, (val) => {
	errorMessageRef.value = val
})
const inputClasses = computed(() => {
	const stateClasses = errorMessageRef.value ? 'ui-input--error' : ''
	const disabledClasses = props.disabled ? 'ui-input--disabled' : ''

	return `ui-input ${stateClasses} ${disabledClasses}`
})

// Password fields get a built-in show/hide toggle (so callers don't hand-roll one).
const revealed = ref(false)
const isPassword = computed(() => props.type === 'password')
const resolvedType = computed(() =>
	isPassword.value && revealed.value ? 'text' : props.type,
)

const handleInput = (event: Event) => {
	const target = event.target as HTMLInputElement | HTMLTextAreaElement
	const value = props.type === 'number' ? Number(target.value) : target.value
	errorMessageRef.value = null
	emit('update:modelValue', value)
}
</script>

<template>
  <div class="space-y-1">
    <label
      v-if="label"
      class="block text-sm font-medium text-gray-700 dark:text-gray-200">
      {{ label }}
      <span
        v-if="required"
        class="text-red-500">*</span>
    </label>
    <div class="relative">
      <textarea
        v-if="type === 'textarea' || type === 'textAria'"
        :value="modelValue"
        :placeholder="placeholder"
        :required="required"
        :disabled="disabled"
        :readonly="readonly"
        :rows="rows"
        :class="inputClasses"
        class="resize-y"
        @input="handleInput" />
      <input
        v-else
        :value="modelValue"
        :type="resolvedType"
        :placeholder="placeholder"
        :disabled="disabled"
        :readonly="readonly"
        :step="step"
        :class="[inputClasses, isPassword ? 'pe-11' : '']"
        @input="handleInput">
      <button
        v-if="isPassword"
        type="button"
        tabindex="-1"
        class="absolute inset-y-0 end-0 flex items-center pe-3.5 text-gray-400 transition hover:text-primary"
        :aria-label="revealed ? 'Hide password' : 'Show password'"
        @click="revealed = !revealed">
        <EyeOff
          v-if="revealed"
          class="h-5 w-5" />
        <Eye
          v-else
          class="h-5 w-5" />
      </button>
      <div
        v-else-if="$slots.icon"
        class="pointer-events-none absolute inset-y-0 end-3 flex items-center text-gray-400">
        <slot name="icon" />
      </div>
    </div>
    <p
      v-if="errorMessageRef"
      class="mt-1 text-sm text-red-600 dark:text-red-400">
      {{ errorMessageRef }}
    </p>
    <p
      v-else-if="helper"
      class="mt-1 text-sm text-gray-500 dark:text-gray-400">
      {{ helper }}
    </p>
  </div>
</template>
