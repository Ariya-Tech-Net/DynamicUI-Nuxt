<script setup lang="ts">
import { computed } from 'vue'
import { Check } from 'lucide-vue-next'
import type { SelectInputOption } from '../../types/SelectInputOption'
import { DEFAULT_UI_THEME, UI_THEME_PREVIEWS, uiThemeName } from '../../utils/uiThemes'

// A single-choice select drawn as cards — every option on screen at once, with its
// description (`display: "cards"`, NUXT_INTEGRATION.md §2.2). `display: "ui-theme"`
// adds a schematic preview of each UI theme on top: the settings screen's look picker,
// where "Material" in a dropdown tells an admin nothing and a picture tells them all.
//
// A radio group under the hood (role="radiogroup" / "radio", arrow keys move the
// choice), and it submits exactly what the dropdown did: the option's value.
const props = withDefaults(defineProps<{
	modelValue?: string | number | null
	options?: SelectInputOption[] | null
	display?: 'cards' | 'ui-theme'
	label?: string
	required?: boolean
	disabled?: boolean
	readonly?: boolean
	error?: string
	helper?: string
	locale?: string
}>(), {
	options: () => [],
	display: 'cards',
	locale: 'en',
})

const emit = defineEmits<{ 'update:modelValue': [value: string | number] }>()

const optionLabel = (o: SelectInputOption) => o.value_translations?.[props.locale] ?? o.text ?? String(o.value)

// Loose, like BaseSelect: a numeric 5 from the API matches the option "5". The empty
// option ("Default") is a real choice here, so '' matches '' rather than meaning unset.
const isSelected = (o: SelectInputOption) => String(props.modelValue ?? '') === String(o.value ?? '')

const locked = computed(() => props.disabled || props.readonly)

const choose = (o: SelectInputOption) => {
	if (!locked.value) emit('update:modelValue', o.value)
}

// Arrow keys walk the group, as they do in a native radio group.
const onKey = (event: KeyboardEvent, index: number) => {
	const list = props.options ?? []
	const rtl = (event.currentTarget as HTMLElement)?.closest('[dir="rtl"]') !== null
	const step = { ArrowDown: 1, ArrowUp: -1, ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[event.key]
	if (!step || !list.length) return
	event.preventDefault()
	const next = (index + step + list.length) % list.length
	choose(list[next])
	const group = (event.currentTarget as HTMLElement).parentElement
	;(group?.children[next] as HTMLElement | undefined)?.focus()
}

// The option's value as a theme's preview traits; the empty "default" option shows
// the default theme.
const preview = (o: SelectInputOption) =>
	UI_THEME_PREVIEWS[o.value === '' || o.value === null ? DEFAULT_UI_THEME : uiThemeName(o.value)]

// Inline styles, not classes: the numbers come from UI_THEME_PREVIEWS at runtime,
// and a class built from them would never survive Tailwind's purge.
const fieldStyle = (o: SelectInputOption) => {
	const p = preview(o)
	if (p.field === 'filled') {
		return { borderRadius: `${p.radius}px ${p.radius}px 0 0`, background: 'rgb(var(--dui-pv-fill))', borderBottom: '1.5px solid rgb(var(--dui-pv-ink) / 0.55)' }
	}
	return {
		borderRadius: `${p.radius}px`,
		border: `${p.border}px solid rgb(var(--dui-pv-line))`,
		...(p.field === 'stroke' ? { borderBottomColor: 'rgb(var(--dui-pv-ink) / 0.6)' } : {}),
		background: 'rgb(var(--dui-pv-surface))',
	}
}
const buttonStyle = (o: SelectInputOption) => {
	const p = preview(o)
	return {
		borderRadius: p.button === 'pill' ? '9999px' : `${Math.min(p.radius, 8)}px`,
		background: p.gradient
			? 'linear-gradient(to right, rgb(var(--c-primary-dark, var(--c-primary))), rgb(var(--c-primary)))'
			: 'rgb(var(--c-primary))',
	}
}
const headerStyle = (o: SelectInputOption) => {
	const h = preview(o).header
	return {
		background: h === 'tint' ? 'rgb(var(--c-primary) / 0.1)' : h === 'gray' ? 'rgb(var(--dui-pv-fill))' : 'transparent',
		borderBottom: '1px solid rgb(var(--dui-pv-line))',
	}
}
const cardStyle = (o: SelectInputOption) => {
	const p = preview(o)
	return {
		borderRadius: `${Math.min(p.radius, 10)}px`,
		boxShadow: p.shadow ? '0 1px 3px rgb(0 0 0 / 0.12)' : 'none',
		border: p.shadow ? '1px solid transparent' : '1px solid rgb(var(--dui-pv-line))',
	}
}
</script>

<template>
  <div class="mb-4">
    <span
      v-if="label"
      class="ui-label mb-1.5">
      {{ label }}
      <span
        v-if="required"
        class="text-red-500">*</span>
    </span>

    <div
      role="radiogroup"
      :aria-label="label"
      class="grid gap-3"
      :class="display === 'ui-theme' ? 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'">
      <button
        v-for="(option, index) in options ?? []"
        :key="String(option.value)"
        type="button"
        role="radio"
        :aria-checked="isSelected(option)"
        :tabindex="isSelected(option) || (!options?.some(isSelected) && index === 0) ? 0 : -1"
        :disabled="disabled"
        class="dui-choice"
        :class="[isSelected(option) ? 'dui-choice--on' : '', error ? 'dui-choice--error' : '', locked ? 'dui-choice--locked' : '']"
        @click="choose(option)"
        @keydown="onKey($event, index)">
        <!-- Schematic of the theme: a card with a field, a button and a table header. -->
        <div
          v-if="display === 'ui-theme'"
          class="dui-pv"
          aria-hidden="true">
          <div
            class="dui-pv-card"
            :style="cardStyle(option)">
            <div class="dui-pv-label" />
            <div
              class="dui-pv-field"
              :style="fieldStyle(option)">
              <span class="dui-pv-text" />
            </div>
            <div class="flex items-center justify-end gap-1">
              <span
                class="dui-pv-btn"
                :class="preview(option).upper ? 'dui-pv-btn--upper' : ''"
                :style="buttonStyle(option)" />
            </div>
            <div
              class="dui-pv-head"
              :style="headerStyle(option)" />
          </div>
        </div>

        <span class="flex items-start gap-2 p-3">
          <span class="min-w-0 flex-1 text-start">
            <span class="block text-sm font-semibold text-gray-900 dark:text-white">{{ optionLabel(option) }}</span>
            <span
              v-if="option.description"
              class="mt-0.5 block text-xs leading-snug text-gray-500 dark:text-gray-400">{{ option.description }}</span>
          </span>
          <span
            class="dui-choice-dot"
            :class="isSelected(option) ? 'dui-choice-dot--on' : ''">
            <Check
              v-if="isSelected(option)"
              class="h-3 w-3"
              :stroke-width="3" />
          </span>
        </span>
      </button>
    </div>

    <p
      v-if="error"
      class="ui-error-text mt-1">
      {{ error }}
    </p>
    <p
      v-else-if="helper"
      class="ui-helper mt-1">
      {{ helper }}
    </p>
  </div>
</template>

<style scoped>
.dui-choice {
  @apply flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white text-start transition
    hover:border-gray-300 hover:shadow-sm
    focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40
    dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/20;
}
.dui-choice--on {
  @apply border-primary ring-1 ring-primary hover:border-primary dark:border-primary;
}
.dui-choice--error {
  @apply border-red-400 dark:border-red-500/60;
}
.dui-choice--locked {
  @apply cursor-not-allowed opacity-60 hover:shadow-none;
}
.dui-choice-dot {
  @apply mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-gray-300
    text-white dark:border-white/25;
}
.dui-choice-dot--on {
  @apply border-primary bg-primary;
}

/* The schematic. Its own neutral palette (light and dark) so it reads the same
   whatever theme the settings page itself is in. The dark values are Tailwind
   `dark:` arbitrary properties because `:global(.dark) .dui-pv` in a scoped block
   compiles to a bare `.dark` — the `.dui-pv` half is dropped. */
.dui-pv {
  --dui-pv-surface: 255 255 255;
  --dui-pv-fill: 243 244 246;
  --dui-pv-line: 209 213 219;
  --dui-pv-ink: 75 85 99;
  @apply border-b border-gray-100 bg-gray-50 px-3 pb-0 pt-3 dark:border-white/10 dark:bg-white/[0.04]
    dark:[--dui-pv-surface:31_41_55] dark:[--dui-pv-fill:55_65_81] dark:[--dui-pv-line:75_85_99] dark:[--dui-pv-ink:209_213_219];
}
.dui-pv-card {
  @apply space-y-1.5 rounded-b-none p-2.5 pb-0;
  background: rgb(var(--dui-pv-surface));
  border-bottom-left-radius: 0 !important;
  border-bottom-right-radius: 0 !important;
}
.dui-pv-label {
  @apply h-1.5 w-8 rounded-full;
  background: rgb(var(--dui-pv-ink) / 0.5);
}
.dui-pv-field {
  @apply flex h-5 items-center px-1.5;
}
.dui-pv-text {
  @apply h-1 w-10 rounded-full;
  background: rgb(var(--dui-pv-ink) / 0.3);
}
.dui-pv-btn {
  @apply block h-4 w-11;
}
/* Uppercase, wide-tracked labels — drawn as a thin, wide bar of "letters". */
.dui-pv-btn--upper {
  @apply w-12;
  background-image: repeating-linear-gradient(to right, rgb(255 255 255 / 0.85) 0 2px, transparent 2px 4px) !important;
  background-size: 60% 2px !important;
  background-position: center !important;
  background-repeat: no-repeat !important;
  background-color: rgb(var(--c-primary));
}
.dui-pv-head {
  @apply -mx-2.5 mt-1 h-3;
}
</style>
