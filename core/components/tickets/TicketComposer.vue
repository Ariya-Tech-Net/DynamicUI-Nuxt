<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { Send, LoaderCircle, Lock } from 'lucide-vue-next'
import { useDynamicUi } from '../../context'
import { appendDictation, type DictationResult, type VoiceSettings } from '../../composables/useVoiceInput'
import VoiceInputButton from '../form/VoiceInputButton.vue'

/**
 * The reply box under a thread: text, dictation, and — for agents — the
 * "internal note" switch. Emits `send`; the thread owns the request.
 *
 * Enter makes a new line and Ctrl/⌘+Enter sends. The other way round sends half
 * a message every time someone on a phone keyboard starts a second paragraph.
 */
const props = withDefaults(defineProps<{
	sending?: boolean
	canInternal?: boolean
	maxLength?: number
	voiceSettings?: VoiceSettings | null
	placeholder?: string | null
}>(), {
	sending: false,
	canInternal: false,
	maxLength: 5000,
	voiceSettings: null,
	placeholder: null,
})

const emit = defineEmits<{
	send: [payload: { body: string; internal: boolean; voice: { language: string; engine: string } | null }]
}>()

const { tr } = useDynamicUi()

const body = ref('')
const internal = ref(false)
const dictated = ref<{ language: string; engine: string } | null>(null)
const voiceStatus = ref('')
const textarea = ref<HTMLTextAreaElement | null>(null)

const canSend = computed(() => !!body.value.trim() && !props.sending)

const onDictated = (result: DictationResult) => {
	body.value = appendDictation(body.value, result.text).slice(0, props.maxLength)
	dictated.value = { language: result.language, engine: result.engine }
	nextTick(() => textarea.value?.focus())
}

const send = () => {
	if (!canSend.value) return
	emit('send', { body: body.value.trim(), internal: internal.value, voice: dictated.value })
}

/** Called by the thread once the reply is saved — a failed send keeps the text. */
const reset = () => {
	body.value = ''
	dictated.value = null
	internal.value = false
}

defineExpose({ reset })
</script>

<template>
  <div
    class="dui-ticket-composer rounded-2xl border bg-white p-2 shadow-sm transition dark:bg-gray-800"
    :class="internal ? 'border-amber-300 dark:border-amber-500/40' : 'border-gray-100 dark:border-white/10'">
    <textarea
      ref="textarea"
      v-model="body"
      rows="2"
      :maxlength="maxLength"
      :placeholder="placeholder ?? (internal
        ? tr('tickets.internal_placeholder', 'Note for other agents — the requester will not see this')
        : tr('tickets.reply_placeholder', 'Write a reply…'))"
      class="max-h-48 min-h-[44px] w-full resize-y border-0 bg-transparent px-2 py-1.5 text-sm text-gray-900 outline-none focus:ring-0 dark:text-white"
      dir="auto"
      @keydown.enter.ctrl.prevent="send"
      @keydown.enter.meta.prevent="send" />

    <div class="flex flex-wrap items-center justify-between gap-2 px-1">
      <div class="flex min-w-0 items-center gap-2">
        <VoiceInputButton
          size="sm"
          :settings="voiceSettings"
          :disabled="sending"
          :inline-status="false"
          @status="voiceStatus = $event"
          @text="onDictated" />
        <label
          v-if="canInternal"
          class="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold transition"
          :class="internal ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5'">
          <input
            v-model="internal"
            type="checkbox"
            class="sr-only">
          <Lock class="h-3.5 w-3.5" />
          {{ tr('tickets.internal_note', 'Internal note') }}
        </label>
        <span
          v-if="voiceStatus"
          class="truncate text-xs text-gray-500 dark:text-gray-400"
          aria-live="polite">{{ voiceStatus }}</span>
      </div>

      <button
        type="button"
        class="ui-btn ui-btn--primary ui-btn--sm inline-flex items-center gap-1.5"
        :disabled="!canSend"
        :title="tr('tickets.send_hint', 'Ctrl + Enter to send')"
        @click="send">
        <LoaderCircle
          v-if="sending"
          class="h-4 w-4 animate-spin" />
        <Send
          v-else
          class="h-4 w-4" />
        {{ internal ? tr('tickets.add_note', 'Add note') : tr('tickets.send', 'Send') }}
      </button>
    </div>
  </div>
</template>
