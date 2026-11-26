<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted } from 'vue'
import { Eye, EyeOff } from 'lucide-vue-next'
import { useDynamicUi } from '../../context'
import VoiceInputButton from './VoiceInputButton.vue'
import DateInput from './DateInput.vue'
import { appendDictation, type DictationResult, type VoiceSettings } from '../../composables/useVoiceInput'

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
	/** Fixed text inside the box before / after the value ("IQD", "kg"). Not submitted. */
	prefix?: string
	suffix?: string
	options?: Array<{}> | [];
	/**
	 * A microphone that dictates into the field — the schema's `voice` (`->voice()`):
	 * `true`, or `{ languages: ['ar', 'ku'] }`. Text and textarea only.
	 */
	voice?: boolean | { languages?: string[] } | null
	/** Overrides the host's `config.voice` (a screen with its own transcribe URL). */
	voiceSettings?: VoiceSettings | null
}

const props = withDefaults(defineProps<Props>(), {
	type: 'text',
	required: false,
	disabled: false,
	readonly: false,
	rows: 3
})
const errorMessageRef = ref(props.error as string)
const { tr } = useDynamicUi()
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

// Hooks for a theme that floats the label INSIDE the field (material). Only text-like
// inputs can: a date/time input always paints its own mask, so its label is
// `pinned` up top, and the widgets in other components (select, tags) keep theirs
// above. Themes that do not float simply ignore these classes.
const PINNED_TYPES = ['date', 'datetime-local', 'time', 'month', 'week']
const isPinned = computed(() => PINNED_TYPES.includes(props.type))
const fieldClasses = computed(() => (props.label
	? ['ui-field--float', isPinned.value ? 'ui-field--pinned' : '']
	: []))

// The float keys off `:placeholder-shown` — i.e. "empty" — which only ever matches
// an input that HAS a placeholder. So a labelled field always gets one: the schema's
// own, or a single space that renders as nothing. (The floating theme hides a real
// placeholder until focus, so it never prints under the label either.)
const resolvedPlaceholder = computed(() => props.placeholder || (props.label ? ' ' : undefined))

// Prefix / suffix: the theme's box (`ui-input`) moves to a wrapper and the real input
// sits bare inside it beside the adornments — every theme draws its focus state with
// `:focus-within`, so the wrapper lights up exactly as a plain field does. A floating
// label can't come down over a fixed "IQD", so an adorned field keeps it raised (the
// wrapper is never `:placeholder-shown`, which is what lowers it).
const isTextarea = computed(() => props.type === 'textarea' || props.type === 'textAria')
const adorned = computed(() => !isTextarea.value && !isPassword.value && !!(props.prefix || props.suffix))

// A textarea grows with its content — from `rows` up to a cap, then it scrolls —
// instead of a 3-line box the user has to drag open for a real description.
const textareaRef = ref<HTMLTextAreaElement | null>(null)
const autogrow = () => {
	const el = textareaRef.value
	// Not laid out yet (hydrating behind a loader, in a closed panel): every height
	// reads 0, and writing that back collapsed the box to a sliver. Leave it at its
	// natural `rows` height; the next value change measures again.
	if (!el || !el.offsetParent) return
	el.style.height = 'auto'
	const natural = el.offsetHeight // `rows` tall, now that the inline height is cleared
	const content = el.scrollHeight + (el.offsetHeight - el.clientHeight)
	el.style.height = `${Math.max(natural, content)}px`
}
onMounted(() => nextTick(autogrow))
// Values that arrive from outside (an edit form loading, a fill action) resize too.
watch(() => props.modelValue, () => nextTick(autogrow))

// Voice: not on a password (dictating one aloud defeats it) or an adorned field
// (the adornments already occupy the end of the box).
const hasVoice = computed(() => !!props.voice && !isPassword.value && !adorned.value && props.type !== 'number')
const voiceLanguages = computed(() => (typeof props.voice === 'object' && props.voice ? props.voice.languages ?? null : null))
const voiceStatus = ref('')
const onDictated = (result: DictationResult) => {
	errorMessageRef.value = null
	emit('update:modelValue', appendDictation(props.modelValue, result.text))
}

// `date` and `datetime-local` draw their own dd/mm/yyyy text (DateInput): the native
// control prints in the visitor's OS locale, which no page can change. Same model.
const isDate = computed(() => props.type === 'date' || props.type === 'datetime-local')
const onDateInput = (value: string) => {
	errorMessageRef.value = null
	emit('update:modelValue', value)
}

const handleInput = (event: Event) => {
	const target = event.target as HTMLInputElement | HTMLTextAreaElement
	const value = props.type === 'number' ? Number(target.value) : target.value
	errorMessageRef.value = null
	emit('update:modelValue', value)
	if (isTextarea.value) autogrow()
}
</script>

<template>
  <div
    class="ui-field"
    :class="fieldClasses">
    <!-- `mb-1` rather than `space-y-1` on the wrapper: a floating theme takes the
         label out of flow, and a sibling margin from space-y would then push the
         field down by a gap that belongs to nothing. -->
    <label
      v-if="label"
      class="ui-label mb-1">
      {{ label }}
      <span
        v-if="required"
        class="text-red-500">*</span>
    </label>
    <div class="relative">
      <textarea
        v-if="isTextarea"
        ref="textareaRef"
        :value="modelValue"
        :placeholder="resolvedPlaceholder"
        :required="required"
        :disabled="disabled"
        :readonly="readonly"
        :rows="rows"
        :class="[inputClasses, hasVoice ? 'pb-11' : '']"
        class="dui-autogrow resize-none"
        @input="handleInput" />
      <DateInput
        v-else-if="isDate"
        :model-value="modelValue"
        :with-time="type === 'datetime-local'"
        :disabled="disabled"
        :readonly="readonly"
        :input-class="inputClasses"
        @update:model-value="onDateInput" />
      <div
        v-else-if="adorned"
        :class="inputClasses"
        class="flex items-center gap-2">
        <span
          v-if="prefix"
          class="dui-adornment">{{ prefix }}</span>
        <input
          :value="modelValue"
          :type="resolvedType"
          :placeholder="resolvedPlaceholder"
          :disabled="disabled"
          :readonly="readonly"
          :step="step"
          class="dui-adorned-input"
          @input="handleInput">
        <span
          v-if="suffix"
          class="dui-adornment">{{ suffix }}</span>
      </div>
      <input
        v-else
        :value="modelValue"
        :type="resolvedType"
        :placeholder="resolvedPlaceholder"
        :disabled="disabled"
        :readonly="readonly"
        :step="step"
        :class="[inputClasses, isPassword ? 'pe-11' : '', hasVoice ? 'pe-24' : '']"
        @input="handleInput">
      <div
        v-if="hasVoice"
        class="absolute end-2 flex items-center"
        :class="isTextarea ? 'bottom-2' : 'inset-y-0'">
        <VoiceInputButton
          size="sm"
          :inline-status="false"
          :languages="voiceLanguages"
          :settings="voiceSettings"
          :disabled="disabled || readonly"
          @status="voiceStatus = $event"
          @text="onDictated" />
      </div>
      <button
        v-if="isPassword"
        type="button"
        tabindex="-1"
        class="absolute inset-y-0 end-0 flex items-center pe-3.5 text-gray-400 transition hover:text-primary"
        :aria-label="revealed ? tr('ui.hide_password', 'Hide password') : tr('ui.show_password', 'Show password')"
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
      v-if="hasVoice && voiceStatus"
      class="ui-helper mt-1"
      aria-live="polite">
      {{ voiceStatus }}
    </p>
    <p
      v-else-if="errorMessageRef"
      class="ui-error-text mt-1">
      {{ errorMessageRef }}
    </p>
    <p
      v-else-if="helper"
      class="ui-helper mt-1">
      {{ helper }}
    </p>
  </div>
</template>
