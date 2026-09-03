<script setup lang="ts">
import {onMounted, ref, watch} from 'vue'
import {ChevronDownIcon, XIcon} from 'lucide-vue-next'
import { useDynamicUi } from '../../context'

const { tr } = useDynamicUi()

interface Props {
	modelValue?: string | number | null
	label?: string
	placeholder?: string
	required?: boolean
	disabled?: boolean
	error?: string | null
	helper?: string | null
	swatches?: string[]
	showPresets?: boolean
	allowClear?: boolean
}

const props = withDefaults(defineProps<Props>(), {
	modelValue: '#ff4d4f',
	placeholder: '#RRGGBB',
	required: false,
	disabled: false,
	error: null,
	helper: null,
	swatches: () => [
		'#FF4D4F', '#FF7A45', '#FFA940', '#FFD666',
		'#73D13D', '#36CFC9', '#40A9FF', '#9254DE',
		'#FF85C0', '#2F54EB', '#1890FF', '#52C41A'
	],
	showPresets: true,
	allowClear: true
})

const emit = defineEmits<{
	(e: 'update:modelValue', value: string | null): void
	(e: 'input', value: string | null): void
}>()

/* -------------------------
   Local reactive state
   ------------------------- */
const internalColor = ref<string | null>(props.modelValue == null ? null : normalizeColor(String(props.modelValue)))
const showPicker = ref(false)
const recent = ref<string[]>([])

/* -------------------------
   Sync props <-> local
   ------------------------- */
watch(
	() => props.modelValue,
	v => {
		const s = v == null ? null : normalizeColor(String(v))
		if (s !== internalColor.value)
		{
			internalColor.value = s
		}
	}
)

watch(internalColor, c => {
	emit('update:modelValue', c)
	emit('input', c)
	if (c)
	{
		pushRecent(c)
	}
})

onMounted(() => {
	// seed recent with current if not already
	if (internalColor.value)
	{
		pushRecent(internalColor.value)
	}
})

/* -------------------------
   Helpers
   ------------------------- */
function normalizeColor(input: string) {
	if (!input)
	{
		return '#000000'
	}
	let s = input.trim()
	if (!s.startsWith('#'))
	{
		s = `#${s}`
	}
	// expand 3-digit hex to 6-digit
	if (/^#[0-9a-fA-F]{3}$/.test(s))
	{
		s = '#' + s.slice(1).split('').map(ch => ch + ch).join('')
	}
	if (!/^#[0-9a-fA-F]{6}$/.test(s))
	{
		return '#000000'
	}
	return s.toUpperCase()
}

function pushRecent(color: string) {
	color = normalizeColor(color)
	if (!color)
	{
		return
	}
	recent.value = [color, ...recent.value.filter(c => c !== color)].slice(0, 8)
}

/* returns black or white depending on contrast */
const contrastText = (hex: string) => {
	const r = parseInt(hex.slice(1, 3), 16)
	const g = parseInt(hex.slice(3, 5), 16)
	const b = parseInt(hex.slice(5, 7), 16)
	// relative luminance (WCAG-ish)
	const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
	return luminance > 0.6 ? '#111827' : '#ffffff'
}


/* -------------------------
   Actions
   ------------------------- */
function pickSwatch(hex: string) {
	internalColor.value = hex
	showPicker.value = false
}

function clearColor() {
	if (props.disabled)
	{
		return
	}
	internalColor.value = null
	showPicker.value = false
}

function onColorInput(e: Event) {
	const v = (e.target as HTMLInputElement).value
	internalColor.value = normalizeColor(v)
}

function onHexChange(e: Event) {
	const v = (e.target as HTMLInputElement).value
	const norm = normalizeColor(v)
	if (norm)
	{
		internalColor.value = norm
	}
}

function togglePicker() {
	if (props.disabled)
	{
		return
	}
	showPicker.value = !showPicker.value
}
</script>

<template>
  <div class="w-full">
    <label v-if="label"
           class="block mb-2 text-sm font-medium text-gray-700 dark:text-gray-200">
      {{ label }}
      <span v-if="required"
            class="text-red-500 ml-1">*</span>
    </label>

    <section class="relative">
      <!-- main control -->
      <div
        class="flex items-center gap-3 w-full rounded-xl border-2 border-gray-200/70 dark:border-gray-600/70 bg-white/70 dark:bg-gray-800/70 backdrop-blur px-1 transition-all duration-200 hover:border-gray-300 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/20"
        aria-haspopup="dialog"
        @click="togglePicker">
        <span
          class="w-10 h-10 rounded-md flex items-center justify-center shrink-0"
          :class="{ 'bg-[length:8px_8px] bg-[linear-gradient(45deg,#e5e7eb_25%,transparent_25%,transparent_75%,#e5e7eb_75%),linear-gradient(45deg,#e5e7eb_25%,transparent_25%,transparent_75%,#e5e7eb_75%)] bg-[position:0_0,4px_4px]': !internalColor }"
          :style="internalColor ? { background: internalColor } : {}">
          <span
            class="text-xs font-semibold"
            :style="{ color: contrastText(internalColor || '#ffffff') }" />
        </span>

        <!-- hex input -->
        <div class="flex-1 grid grid-cols-2 gap-2 items-center">
          <input
            class="col-span-1 bg-transparent border-none focus:ring-0 text-sm font-medium text-gray-800 dark:text-gray-100 focus:outline-0"
            :value="internalColor"
            :placeholder="placeholder"
            :disabled="disabled"
            :aria-label="tr('color_picker.hex_label', 'Hex color')"
            @input="onHexChange">
          <div class="col-span-1">
            <input
              :aria-label="tr('color_picker.swatch_input', 'Color swatch input')"
              type="color"
              :value="internalColor || '#000000'"
              :disabled="disabled"
              class="w-full h-10 p-0 border-none bg-transparent cursor-pointer"
              @input="onColorInput">
          </div>
        </div>
        <button
          v-if="allowClear && internalColor && !disabled"
          type="button"
          :aria-label="tr('color_picker.clear', 'Clear color')"
          class="shrink-0 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          @click.stop="clearColor">
          <XIcon class="h-4 w-4" />
        </button>
        <ChevronDownIcon class="me-2 h-5 w-5 text-gray-400" />
      </div>

      <!-- popover -->
      <transition name="fade">
        <div
          v-if="showPicker"
          class="absolute z-40 left-0 mt-2 w-full p-4 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl"
          role="dialog"
          :aria-label="tr('color_picker.dialog', 'Color picker')">
          <div class="grid grid-cols-6 gap-2">
            <template v-for="sw in (props.showPresets ? props.swatches : [])"
                      :key="sw">
              <button
                type="button"
                :title="sw"
                class="w-full h-10 rounded-md shadow-sm transform hover:scale-105 transition-transform"
                :style="{ background: sw }"
                :aria-label="tr('color_picker.select_color', 'Select color')"
                @click="pickSwatch(sw)" />
            </template>
          </div>

          <div class="mt-4 flex items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-md border"
                   :style="internalColor ? { background: internalColor } : {}" />
              <div class="flex flex-col">
                <span class="text-sm font-medium text-gray-800 dark:text-gray-100">{{ internalColor || tr('color_picker.no_color', 'No color') }}</span>
              </div>
            </div>

            <div class="flex gap-2">
              <button v-if="allowClear"
                      type="button"
                      class="rounded-lg border border-gray-200 dark:border-gray-600 px-4 py-2 text-sm font-semibold text-gray-600 dark:text-gray-300 transition-colors hover:bg-gray-50 dark:hover:bg-gray-700"
                      @click="clearColor">
                {{ tr('color_picker.clear', 'Clear') }}
              </button>
              <button type="button"
                      class="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-light"
                      @click="showPicker = false">
                {{ tr('color_picker.done', 'Done') }}
              </button>
            </div>
          </div>

          <p v-if="error"
             class="mt-3 text-sm text-red-600">
            {{ error }}
          </p>
          <p v-else-if="helper"
             class="mt-3 text-sm text-gray-500">
            {{ helper }}
          </p>
        </div>
      </transition>
    </section>
  </div>
</template>
