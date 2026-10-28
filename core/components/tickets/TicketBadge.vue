<script setup lang="ts">
import { computed } from 'vue'
import { hexToChannels } from '../../utils/brandTheme'
import type { TicketOption } from '../../types/DynamicTicket'

/**
 * A status / priority / category pill, coloured from the server's option
 * (`meta.statuses[].color`), so the colours here can never disagree with the
 * agent table's badges. Colours are hex-validated before they reach `style`.
 */
const props = defineProps<{
	value?: string | null
	/** The option list to look `value` up in (meta.statuses, meta.priorities…). */
	options?: TicketOption[] | null
	/** Shown when the option list has no label (or is not loaded yet). */
	label?: string | null
}>()

const option = computed(() => props.options?.find((o) => o.value === props.value) ?? null)
const text = computed(() => option.value?.label ?? props.label ?? props.value ?? '')

const style = computed(() => {
	const bg = option.value?.color?.background_color
	const fg = option.value?.color?.text_color
	return hexToChannels(bg) && hexToChannels(fg) ? { backgroundColor: bg, color: fg } : {}
})
</script>

<template>
  <span
    v-if="text"
    class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
    :class="Object.keys(style).length ? '' : 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300'"
    :style="style">
    {{ text }}
  </span>
</template>
