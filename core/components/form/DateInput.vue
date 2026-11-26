<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { CalendarDays } from 'lucide-vue-next'
import { useDynamicUi } from '../../context'
import { formatDateInput, parseDateInput, maskDateDigits } from '../../utils/dateInput'

/**
 * A date (or date + time) field that always READS dd/mm/yyyy — `26/11/2026`,
 * `26/11/2026 14:30` — whatever the browser's language.
 *
 * Why not `<input type="date">`: the native control draws its text in the format of
 * the visitor's OPERATING SYSTEM locale, and no attribute, CSS or `lang` changes it. An
 * English-US Windows showed `11/26/2026`, so `03/04/2026` meant March to one admin and
 * April to the next. The only way to a fixed format is to draw the text ourselves.
 *
 * What stays native is the calendar: the button opens a hidden `<input type="date">`
 * with `showPicker()`, so picking a day is still the browser's own, accessible,
 * mobile-friendly picker. Its value is ISO, which is all we read from it.
 *
 * The model is unchanged from the native input — `yyyy-mm-dd`, or `yyyy-mm-ddTHH:mm`
 * with `withTime` — so the backend contract, validation rules and every caller stay
 * exactly as they were. Typing emits only once the text is a complete, real date (so
 * `31/02` never reaches the model); an incomplete or impossible entry is put back to
 * the last good value on blur, and clearing the box emits ''.
 */
const props = withDefaults(defineProps<{
	modelValue?: string | number | null
	withTime?: boolean
	disabled?: boolean
	readonly?: boolean
	placeholder?: string
	/** The theme's box classes (`ui-input`, error/disabled states) from the caller. */
	inputClass?: string | string[] | Record<string, boolean>
}>(), {
	withTime: false,
	disabled: false,
	readonly: false,
})

const emit = defineEmits<{
	'update:modelValue': [value: string]
	/** Enter in the text box — the inline cell editor commits on it. */
	'enter': []
	/** A day chosen from the calendar (after `update:modelValue`) — a finished choice. */
	'picked': [value: string]
	/** Focus left the whole control (text box, button and picker) — see `onFocusOut`. */
	'leave': []
}>()

const { tr } = useDynamicUi()

const text = ref(formatDateInput(props.modelValue, props.withTime))
const textEl = ref<HTMLInputElement | null>(null)
const pickerEl = ref<HTMLInputElement | null>(null)
const rootEl = ref<HTMLElement | null>(null)

// A value from outside (an edit form loading, a fill action) repaints the text —
// unless it is the value this box just emitted, which would reformat under the caret.
let lastEmitted: string | null = null
watch(() => [props.modelValue, props.withTime] as const, ([value]) => {
	if (value === lastEmitted) return
	text.value = formatDateInput(value, props.withTime)
})

const shape = computed(() => (props.withTime ? 'dd/mm/yyyy hh:mm' : 'dd/mm/yyyy'))
const isoForPicker = computed(() => {
	const v = props.modelValue == null ? '' : String(props.modelValue)
	return props.withTime ? v.slice(0, 16) : v.slice(0, 10)
})

function emitValue(iso: string) {
	lastEmitted = iso
	emit('update:modelValue', iso)
}

/**
 * Re-mask on every keystroke: digits only, separators inserted, at most the shape's
 * length. The caret is put back after the same number of DIGITS it followed, so
 * fixing the month in the middle of a full date does not throw it to the end.
 */
function onInput(event: Event) {
	const el = event.target as HTMLInputElement
	const caret = el.selectionStart ?? el.value.length
	const digitsBefore = el.value.slice(0, caret).replace(/\D/g, '').length

	const masked = maskDateDigits(el.value, props.withTime)
	text.value = masked
	if (el.value !== masked) {
		el.value = masked
		let pos = 0
		for (let seen = 0; pos < masked.length && seen < digitsBefore; pos++) {
			if (/\d/.test(masked[pos])) seen++
		}
		el.setSelectionRange(pos, pos)
	}

	if (masked === '') {
		emitValue('')
		return
	}
	const iso = parseDateInput(masked, props.withTime)
	if (iso !== null) emitValue(iso)
}

/** Back to the last good value when the text is incomplete or not a real date. */
function settle() {
	if (text.value !== '' && parseDateInput(text.value, props.withTime) === null) {
		text.value = formatDateInput(props.modelValue, props.withTime)
	}
}

function openPicker() {
	if (props.disabled || props.readonly) return
	const el = pickerEl.value
	if (!el) return
	el.value = isoForPicker.value
	// showPicker() needs a user gesture, which this click is. Older engines lack it:
	// focusing and clicking the (invisible) native input opens the picker there.
	try {
		if (typeof el.showPicker === 'function') {
			el.showPicker()
			return
		}
	}
	catch { /* not allowed here (e.g. cross-origin iframe): fall through */ }
	el.focus()
	el.click()
}

function onPicked(event: Event) {
	const iso = (event.target as HTMLInputElement).value
	if (!iso) return
	text.value = formatDateInput(iso, props.withTime)
	emitValue(iso)
	emit('picked', iso)
	textEl.value?.focus()
}

/**
 * `leave` fires only when focus goes OUTSIDE this control. Moving from the text box to
 * the calendar button (or into the hidden picker input) is not leaving — the inline
 * cell editor commits on leave, and committing on that inner hop closed the editor
 * the moment the calendar was clicked.
 */
function onFocusOut(event: FocusEvent) {
	const next = event.relatedTarget as Node | null
	if (next && rootEl.value?.contains(next)) return
	settle()
	emit('leave')
}

defineExpose({ focus: () => textEl.value?.focus(), select: () => textEl.value?.select() })
</script>

<template>
  <div
    ref="rootEl"
    class="relative"
    @focusout="onFocusOut">
    <input
      ref="textEl"
      :value="text"
      type="text"
      inputmode="numeric"
      autocomplete="off"
      dir="ltr"
      :placeholder="placeholder || shape"
      :maxlength="shape.length"
      :disabled="disabled"
      :readonly="readonly"
      :class="inputClass"
      class="pe-10"
      @input="onInput"
      @keydown.enter="settle(); emit('enter')">
    <button
      type="button"
      class="absolute inset-y-0 end-0 flex items-center pe-3 text-gray-400 transition hover:text-primary disabled:pointer-events-none"
      :disabled="disabled || readonly"
      :aria-label="tr('ui.open_calendar', 'Open calendar')"
      @click="openPicker">
      <CalendarDays class="h-4 w-4" />
    </button>
    <!-- The native picker, invisible and out of the tab order, anchored under the
         button so the browser opens its calendar there. -->
    <input
      ref="pickerEl"
      :type="withTime ? 'datetime-local' : 'date'"
      tabindex="-1"
      aria-hidden="true"
      class="pointer-events-none absolute bottom-0 end-0 h-px w-px opacity-0"
      @change="onPicked">
  </div>
</template>
