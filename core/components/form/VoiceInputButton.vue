<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Mic, Square, LoaderCircle, ChevronDown, Check } from 'lucide-vue-next'
import { useDynamicUi } from '../../context'
import {
	DEFAULT_VOICE_LANGUAGES,
	mergeVoiceSettings,
	useVoiceInput,
	voiceLanguages,
	type DictationResult,
	type VoiceSettings,
} from '../../composables/useVoiceInput'

/**
 * Microphone + spoken-language picker. Emits `text` with each finished piece of
 * dictation; the parent decides where it goes (usually `appendDictation`).
 *
 * The LANGUAGE is the user's to pick, independently of the interface language: a
 * Kurdish-speaking customer on an Arabic UI still dictates in Kurdish. The choice
 * is remembered per browser. Languages that cannot run here are listed but
 * disabled, so the user learns that before speaking rather than after.
 *
 * Settings: the host's `config.voice`, overridden by `settings` (a ticket portal's
 * `meta.voice` carries its own transcribe URL).
 */
const props = withDefaults(defineProps<{
	settings?: VoiceSettings | null
	/** Restrict to these codes (a field's `voice.languages`). */
	languages?: string[] | null
	disabled?: boolean
	size?: 'sm' | 'md'
	/** Render the status line next to the buttons (off when the parent shows it). */
	inlineStatus?: boolean
}>(), {
	settings: null,
	languages: null,
	disabled: false,
	size: 'md',
	inlineStatus: true,
})

const emit = defineEmits<{
	text: [result: DictationResult]
	status: [message: string]
	active: [active: boolean]
}>()

const { config, tr } = useDynamicUi()

const resolved = () => mergeVoiceSettings(config.voice, props.settings)

const voice = useVoiceInput({
	settings: () => ({ ...resolved(), languages: filteredLanguages() }),
	onText: (result) => emit('text', result),
})

// Restriction applied to the MAP itself, so the composable's own fallback
// ("first available") can never pick a language this field excluded.
// Applied to the DEFAULT map too: a host that never configured languages still
// gets the field's restriction honoured.
function filteredLanguages() {
	const configured = resolved().languages
	if (!props.languages?.length) return configured
	const all = configured && Object.keys(configured).length ? configured : DEFAULT_VOICE_LANGUAGES
	return Object.fromEntries(Object.entries(all).filter(([code]) => props.languages!.includes(code)))
}

const options = computed(() => voiceLanguages({ ...resolved(), languages: filteredLanguages() }))
const current = computed(() => options.value.find((l) => l.code === voice.language.value) ?? options.value.find((l) => l.available) ?? options.value[0])
const enabled = computed(() => resolved().enabled !== false && options.value.some((l) => l.available))

const busy = computed(() => voice.status.value !== 'idle')
const transcribing = computed(() => voice.status.value === 'transcribing')

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

const statusText = computed(() => {
	switch (voice.status.value) {
		case 'listening': return voice.interim.value || tr('voice.listening', 'Listening… speak now')
		case 'recording': return `${tr('voice.recording', 'Recording — tap to finish')} ${clock(voice.elapsed.value)}`
		case 'transcribing': return tr('voice.transcribing', 'Turning speech into text…')
		default: return voice.errorMessage(voice.error.value)
	}
})

watch(statusText, (message) => emit('status', message))
watch(busy, (value) => emit('active', value))

const menuOpen = ref(false)
const root = ref<HTMLElement | null>(null)
const chip = ref<HTMLElement | null>(null)
const menu = ref<HTMLElement | null>(null)

// The menu is teleported to <body> and placed with `position: fixed` from the chip's
// rect, so no `overflow: hidden` ancestor can clip it and it always lands on screen:
// below the chip when there is room, above it otherwise, and shifted sideways so it
// never runs past either edge of the viewport (the chip is often at the very start
// of a card on a phone, where a menu anchored to its end ran off the screen).
const menuStyle = ref<Record<string, string>>({})
const GAP = 4
const EDGE = 8

function place() {
	const anchor = chip.value?.getBoundingClientRect()
	const el = menu.value
	if (!anchor || !el) return
	const vw = window.innerWidth
	const vh = window.innerHeight
	const width = Math.min(el.offsetWidth, vw - EDGE * 2)
	const height = el.offsetHeight
	const below = vh - anchor.bottom - GAP - EDGE
	const above = anchor.top - GAP - EDGE
	const openUp = below < height && above > below
	const rtl = getComputedStyle(chip.value!).direction === 'rtl'
	// Align with the chip's start edge, then clamp into the viewport.
	let left = rtl ? anchor.right - width : anchor.left
	left = Math.max(EDGE, Math.min(left, vw - EDGE - width))
	const room = Math.max(openUp ? above : below, 120)
	menuStyle.value = {
		left: `${left}px`,
		top: openUp ? `${Math.max(EDGE, anchor.top - GAP - Math.min(height, room))}px` : `${anchor.bottom + GAP}px`,
		maxWidth: `${vw - EDGE * 2}px`,
		maxHeight: `${room}px`,
	}
}

const reposition = () => { if (menuOpen.value) place() }

watch(menuOpen, async (open) => {
	if (!open) return
	// First paint off-screen to measure, then place.
	menuStyle.value = { left: '-9999px', top: '0px' }
	await nextTick()
	place()
})

const onDocumentClick = (e: MouseEvent) => {
	const target = e.target as Node
	if (menuOpen.value && !root.value?.contains(target) && !menu.value?.contains(target)) menuOpen.value = false
}
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') menuOpen.value = false }
onMounted(() => {
	document.addEventListener('click', onDocumentClick)
	document.addEventListener('keydown', onKey)
	window.addEventListener('resize', reposition)
	window.addEventListener('scroll', reposition, true)
})
onBeforeUnmount(() => {
	document.removeEventListener('click', onDocumentClick)
	document.removeEventListener('keydown', onKey)
	window.removeEventListener('resize', reposition)
	window.removeEventListener('scroll', reposition, true)
})

const pick = (code: string) => {
	voice.setLanguage(code)
	menuOpen.value = false
}

const toggle = () => {
	if (props.disabled || transcribing.value) return
	menuOpen.value = false
	busy.value ? voice.stop() : voice.start(current.value?.code)
}

const SIZE = {
	sm: { button: 'h-7 w-7', icon: 'h-3.5 w-3.5', chip: 'h-7 px-1.5 text-[10px]' },
	md: { button: 'h-9 w-9', icon: 'h-4 w-4', chip: 'h-9 px-2 text-xs' },
}
const sizes = computed(() => SIZE[props.size] ?? SIZE.md)

defineExpose({ start: voice.start, stop: voice.stop, cancel: voice.cancel })
</script>

<template>
  <div
    v-if="enabled"
    ref="root"
    class="dui-voice relative inline-flex items-center gap-1">
    <button
      ref="chip"
      type="button"
      class="inline-flex items-center gap-0.5 rounded-full border border-gray-200 font-semibold text-gray-600 transition hover:border-primary hover:text-primary disabled:opacity-50 dark:border-white/10 dark:text-gray-300"
      :class="sizes.chip"
      :disabled="disabled || busy"
      :aria-label="tr('voice.language', 'Spoken language')"
      :aria-expanded="menuOpen"
      @click.stop="menuOpen = !menuOpen">
      {{ current?.code.toUpperCase() }}
      <ChevronDown class="h-3 w-3" />
    </button>

    <button
      type="button"
      class="inline-flex shrink-0 items-center justify-center rounded-full transition disabled:opacity-50"
      :class="[
        sizes.button,
        busy && !transcribing
          ? 'animate-pulse bg-red-500 text-white shadow-md shadow-red-500/30'
          : 'bg-primary/10 text-primary hover:bg-primary hover:text-white',
      ]"
      :disabled="disabled || transcribing || !current?.available"
      :aria-pressed="busy"
      :aria-label="busy ? tr('voice.stop', 'Stop dictation') : tr('voice.start', 'Dictate')"
      :title="busy ? tr('voice.stop', 'Stop dictation') : `${tr('voice.start', 'Dictate')} — ${current?.name ?? ''}`"
      @click="toggle">
      <LoaderCircle
        v-if="transcribing"
        :class="[sizes.icon, 'animate-spin']" />
      <Square
        v-else-if="busy"
        :class="sizes.icon" />
      <Mic
        v-else
        :class="sizes.icon" />
    </button>

    <span
      v-if="inlineStatus && statusText"
      class="max-w-[16rem] truncate text-xs"
      :class="voice.error.value && !busy ? 'text-red-500' : 'text-gray-500 dark:text-gray-400'"
      aria-live="polite">{{ statusText }}</span>

    <Teleport to="body">
    <ul
      v-if="menuOpen"
      ref="menu"
      class="dui-voice-menu fixed z-[1000] min-w-[10rem] overflow-y-auto rounded-xl border border-gray-100 bg-white py-1 text-sm text-gray-900 shadow-lg dark:border-white/10 dark:bg-gray-800 dark:text-gray-100"
      :style="menuStyle"
      role="listbox">
      <li
        v-for="option in options"
        :key="option.code">
        <button
          type="button"
          role="option"
          class="flex w-full items-center justify-between gap-3 px-3 py-2 text-start transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/5"
          :aria-selected="option.code === current?.code"
          :disabled="!option.available"
          :title="option.available ? '' : tr('voice.unsupported', 'Voice input isn\'t available for this language here.')"
          @click="pick(option.code)">
          <span :lang="option.code">{{ option.name }}</span>
          <Check
            v-if="option.code === current?.code"
            class="h-4 w-4 text-primary" />
        </button>
      </li>
    </ul>
    </Teleport>
  </div>
</template>
