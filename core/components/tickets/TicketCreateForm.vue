<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Send, Link2 } from 'lucide-vue-next'
import { useDynamicUi } from '../../context'
import { subjectFromSpeech, useTicketsApi } from '../../composables/useTicketsApi'
import { appendDictation, mergeVoiceSettings, type DictationResult } from '../../composables/useVoiceInput'
import { extractLaravelErrors } from '../../utils/extractLaravelErrors'
import BaseInput from '../form/BaseInput.vue'
import BaseButton from '../form/BaseButton.vue'
import BaseErrorMessage from '../base/BaseErrorMessage.vue'
import VoiceInputButton from '../form/VoiceInputButton.vue'
import type { Ticket, TicketMeta } from '../../types/DynamicTicket'

/**
 * Open a ticket, on any owner portal (§16).
 *
 *     <TicketCreateForm api="customer/tickets" :related="{ type: 'order', id: orderId, label: '#1042' }"
 *                       link="/tickets/:id" />
 *
 * The categories, priorities, limits and voice settings all come from the portal's
 * `meta`, so a host that configures an `urgent` priority gets the chip without a
 * frontend change.
 *
 * Voice: "Describe your problem" records ONE description and fills the whole form
 * from it — the message gets the full text, the subject its first sentence. Each
 * field also has its own microphone for corrections.
 */
const props = withDefaults(defineProps<{
	api: string
	/** What it is about — e.g. the order the customer came from. */
	related?: { type: string; id: string | number; label?: string | null } | null
	/** Where to go once created, `:id` replaced. Without it, only `created` is emitted. */
	link?: string | null
	initialSubject?: string
	initialBody?: string
}>(), {
	related: null,
	link: null,
	initialSubject: '',
	initialBody: '',
})

const emit = defineEmits<{ created: [ticket: Ticket] }>()

const { tr, notify, navigate, config } = useDynamicUi()
const client = useTicketsApi(props.api)

const meta = ref<TicketMeta | null>(null)
const subject = ref(props.initialSubject)
const body = ref(props.initialBody)
const category = ref('')
const priority = ref('')
const errors = ref<Record<string, string>>({})
const submitting = ref(false)
const voiceStatus = ref('')
/** How the message was written, kept on it for support ("dictated in Kurdish"). */
const dictated = ref<{ language: string; engine: string } | null>(null)

onMounted(async () => {
	try {
		meta.value = await client.meta()
		category.value ||= meta.value.defaults.category
		priority.value ||= meta.value.defaults.priority
	} catch {
		notify.error(tr('ui.error', 'Something went wrong'))
	}
})

const voiceSettings = computed(() => mergeVoiceSettings(config.voice, meta.value?.voice))
const maxSubject = computed(() => meta.value?.limits.subject ?? 150)

const remember = (result: DictationResult) => {
	dictated.value = { language: result.language, engine: result.engine }
}

// The whole-form dictation: message gets everything, subject its opening.
const onDescribe = (result: DictationResult) => {
	remember(result)
	body.value = appendDictation(body.value, result.text)
	if (!subject.value.trim()) subject.value = subjectFromSpeech(result.text, maxSubject.value)
	errors.value = {}
}

// Typing and a field's own microphone both arrive here — BaseInput has already
// appended the dictated words to the value.
const setField = (field: 'subject' | 'body', value: string) => {
	if (field === 'subject') subject.value = value.slice(0, maxSubject.value)
	else body.value = value
}

const relatedLabel = computed(() => {
	if (!props.related) return null
	const type = meta.value?.related.find((r) => r.type === props.related!.type)?.label ?? props.related.type
	return `${type}: ${props.related.label ?? `#${props.related.id}`}`
})

// The button stays ENABLED on an incomplete form: a disabled button gives no
// reason, while submitting marks exactly the empty fields.
const validate = () => {
	const e: Record<string, string> = {}
	const required = tr('tickets.required', 'This field is required')
	if (!subject.value.trim()) e.subject = required
	if (!body.value.trim()) e.body = required
	return e
}

async function submit() {
	if (submitting.value) return
	const problems = validate()
	if (Object.keys(problems).length) {
		errors.value = problems
		return
	}

	errors.value = {}
	submitting.value = true
	try {
		const res = await client.open({
			subject: subject.value.trim(),
			body: body.value.trim(),
			category: category.value || undefined,
			priority: priority.value || undefined,
			...(props.related ? { related_type: props.related.type, related_id: String(props.related.id) } : {}),
			...(dictated.value ? { voice: dictated.value } : {}),
		})
		notify.success(res.message ?? tr('tickets.created', 'Your ticket has been created.'))
		emit('created', res.ticket)
		if (props.link) navigate(props.link.replace(':id', encodeURIComponent(res.ticket.id)))
	} catch (err) {
		errors.value = extractLaravelErrors(err) as Record<string, string>
		notify.error(errors.value.general ?? tr('ui.error', 'Something went wrong'))
	} finally {
		submitting.value = false
	}
}
</script>

<template>
  <form
    class="dui-ticket-create space-y-5"
    novalidate
    @submit.prevent="submit">
    <!-- Speak once, fill the form. -->
    <div class="flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4">
      <VoiceInputButton
        :settings="voiceSettings"
        :inline-status="false"
        @text="onDescribe"
        @status="voiceStatus = $event" />
      <div class="min-w-0">
        <p class="text-sm font-semibold text-gray-900 dark:text-white">
          {{ tr('tickets.describe_by_voice', 'Describe your problem by voice') }}
        </p>
        <p
          class="text-xs text-gray-500 dark:text-gray-400"
          aria-live="polite">
          {{ voiceStatus || tr('tickets.describe_by_voice_hint', 'Speak in Arabic, English or Kurdish — we fill in the form for you.') }}
        </p>
      </div>
    </div>

    <p
      v-if="relatedLabel"
      class="inline-flex items-center gap-1.5 rounded-xl bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700 dark:bg-white/10 dark:text-gray-200">
      <Link2 class="h-4 w-4" />
      <span dir="auto">{{ relatedLabel }}</span>
    </p>

    <BaseInput
      :model-value="subject"
      :label="tr('tickets.subject', 'Subject')"
      :placeholder="tr('tickets.subject_placeholder', 'What is it about?')"
      :error="errors.subject"
      :voice-settings="voiceSettings"
      voice
      required
      @update:model-value="(v) => setField('subject', String(v))" />

    <div v-if="meta && meta.categories.length > 1">
      <span class="ui-label mb-1.5 block">{{ tr('tickets.category', 'Category') }}</span>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="c in meta.categories"
          :key="c.value"
          type="button"
          class="rounded-full border px-3 py-1.5 text-xs font-semibold transition"
          :class="category === c.value
            ? 'border-primary bg-primary/10 text-primary'
            : 'border-gray-200 text-gray-600 hover:border-primary/50 dark:border-white/10 dark:text-gray-300'"
          :aria-pressed="category === c.value"
          @click="category = c.value">
          {{ c.label }}
        </button>
      </div>
      <BaseErrorMessage :message="errors.category" />
    </div>

    <div v-if="meta && meta.priorities.length > 1">
      <span class="ui-label mb-1.5 block">{{ tr('tickets.priority', 'Priority') }}</span>
      <div
        class="grid gap-2"
        :style="{ gridTemplateColumns: `repeat(${Math.min(meta.priorities.length, 4)}, minmax(0, 1fr))` }">
        <button
          v-for="p in meta.priorities"
          :key="p.value"
          type="button"
          class="rounded-xl border-2 px-2 py-2 text-xs font-bold transition active:scale-95"
          :class="priority === p.value
            ? 'border-primary bg-primary/5 text-primary'
            : 'border-gray-100 text-gray-500 hover:border-primary/40 dark:border-white/10 dark:text-gray-400'"
          :aria-pressed="priority === p.value"
          @click="priority = p.value">
          {{ p.label }}
        </button>
      </div>
      <BaseErrorMessage :message="errors.priority" />
    </div>

    <BaseInput
      :model-value="body"
      type="textarea"
      :rows="6"
      :label="tr('tickets.message', 'Message')"
      :placeholder="tr('tickets.message_placeholder', 'Tell us what happened…')"
      :error="errors.body"
      :voice-settings="voiceSettings"
      voice
      required
      @update:model-value="(v) => setField('body', String(v))" />

    <BaseErrorMessage :message="errors.general || errors.related_id" />

    <BaseButton
      type="submit"
      size="lg"
      full-width
      :is-loading="submitting">
      <span class="inline-flex items-center gap-2">
        <Send class="h-4 w-4" />
        {{ tr('tickets.create', 'Send ticket') }}
      </span>
    </BaseButton>
  </form>
</template>
