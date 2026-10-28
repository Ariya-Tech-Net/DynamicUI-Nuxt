<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ArrowLeft, Lock, Mic, Trash2, UserCheck, UserMinus, CheckCircle2, Link2 } from 'lucide-vue-next'
import { useDynamicUi } from '../../context'
import { safeTicketLink, useTicketsApi } from '../../composables/useTicketsApi'
import { mergeVoiceSettings } from '../../composables/useVoiceInput'
import { extractLaravelErrors } from '../../utils/extractLaravelErrors'
import { formatDateFull, formatRelative } from '../../utils/formatDate'
import { hexToChannels } from '../../utils/brandTheme'
import BaseModal from '../base/BaseModal.vue'
import BaseRating from '../form/BaseRating.vue'
import StarRating from '../base/StarRating.vue'
import TicketBadge from './TicketBadge.vue'
import TicketComposer from './TicketComposer.vue'
import type { Ticket, TicketMessage, TicketMeta } from '../../types/DynamicTicket'

/**
 * One ticket's conversation, for EITHER side (§16):
 *
 *     <TicketThread api="customer/tickets" :ticket-id="id" back-link="/tickets" />
 *     <TicketThread api="admin/tickets"    :ticket-id="id" back-link="/tickets" />
 *
 * The portal decides what is drawn, through the ticket's `permissions`: an owner
 * gets "close", an agent gets triage, assignment, internal notes and delete. The
 * component never asks "am I an admin?" — a host whose staff and customers are
 * the same model would get that wrong, and the server already knows.
 *
 * Polls every `poll` seconds while the tab is visible, so a reply from the other
 * side appears without a reload. Set `poll` to 0 when the host pushes updates
 * itself (call the exposed `refresh()`).
 */
const props = withDefaults(defineProps<{
	api: string
	ticketId: string
	backLink?: string | null
	/** Where to go after an agent deletes the ticket. Defaults to `backLink`. */
	afterDelete?: string | null
	poll?: number
}>(), {
	backLink: null,
	afterDelete: null,
	poll: 20,
})

const emit = defineEmits<{ loaded: [ticket: Ticket]; updated: [ticket: Ticket]; deleted: [id: string] }>()

const { tr, notify, navigate, config } = useDynamicUi()
const client = useTicketsApi(props.api)

const meta = ref<TicketMeta | null>(null)
const ticket = ref<Ticket | null>(null)
const loading = ref(true)
const notFound = ref(false)
const sending = ref(false)
const busy = ref(false)
const confirmDelete = ref(false)
const composer = ref<InstanceType<typeof TicketComposer> | null>(null)
const timeline = ref<HTMLElement | null>(null)

const voiceSettings = computed(() => mergeVoiceSettings(config.voice, meta.value?.voice))
const can = computed(() => ticket.value?.permissions ?? { can_reply: false, can_close: false, can_update: false, can_delete: false, can_internal: false })
const isAgent = computed(() => can.value.can_update)

async function load(silent = false) {
	if (!silent) loading.value = true
	try {
		const fresh = await client.show(props.ticketId)
		const grew = (fresh.messages?.length ?? 0) !== (ticket.value?.messages?.length ?? 0)
		ticket.value = fresh
		notFound.value = false
		if (!silent) emit('loaded', fresh)
		if (grew) scrollToEnd()
	} catch (err: any) {
		if (!silent) {
			ticket.value = null
			notFound.value = true
		}
	} finally {
		loading.value = false
	}
}

const scrollToEnd = () => nextTick(() => {
	const el = timeline.value
	if (el) el.scrollTop = el.scrollHeight
})

let timer: ReturnType<typeof setInterval> | null = null
onMounted(async () => {
	client.meta().then((m) => (meta.value = m)).catch(() => {})
	await load()
	if (props.poll > 0) {
		timer = setInterval(() => {
			// No point polling a background tab; the next visible tick catches up.
			if (typeof document === 'undefined' || document.visibilityState === 'visible') load(true)
		}, props.poll * 1000)
	}
})
onBeforeUnmount(() => timer && clearInterval(timer))
watch(() => props.ticketId, () => load())

const apply = (fresh: Ticket, message?: string) => {
	ticket.value = fresh
	emit('updated', fresh)
	if (message) notify.success(message)
}

const fail = (err: unknown) => notify.error(extractLaravelErrors(err).general ?? tr('ui.error', 'Something went wrong'))

async function onSend(payload: { body: string; internal: boolean; voice: { language: string; engine: string } | null }) {
	if (!ticket.value) return
	sending.value = true
	try {
		const res = await client.reply(ticket.value.id, payload.body, { internal: payload.internal, voice: payload.voice })
		composer.value?.reset()
		apply(res.ticket)
		scrollToEnd()
	} catch (err) {
		fail(err)
	} finally {
		sending.value = false
	}
}

async function run(action: () => Promise<{ ticket: Ticket; message?: string }>) {
	busy.value = true
	try {
		const res = await action()
		apply(res.ticket, res.message)
	} catch (err) {
		fail(err)
	} finally {
		busy.value = false
	}
}

// CSAT: the owner rates a resolved ticket; both sides see the answer.
const rating = ref<number | null>(null)
const ratingComment = ref('')
const rating_busy = ref(false)
watch(() => ticket.value?.csat?.rating, (r) => { if (r) rating.value = r }, { immediate: true })

async function submitRating() {
	if (!ticket.value || !rating.value) return
	rating_busy.value = true
	try {
		const res = await client.rate(ticket.value.id, rating.value, ratingComment.value.trim() || null)
		apply(res.ticket, res.message)
	} catch (err) {
		fail(err)
	} finally {
		rating_busy.value = false
	}
}

// The SLA badge's colours come from the server; validated like TicketBadge's.
const slaStyle = computed(() => {
	const c = ticket.value?.sla?.color
	return c && hexToChannels(c.background_color) && hexToChannels(c.text_color)
		? { backgroundColor: c.background_color, color: c.text_color }
		: {}
})
const slaDue = computed(() => {
	const s = ticket.value?.sla
	if (!s || s.resolved_at) return null
	const due = s.first_responded_at ? s.resolution_due_at : s.first_response_due_at
	return due ? when(due) : null
})

const triage = (changes: Record<string, string | null>) => run(() => client.update(ticket.value!.id, changes))
const close = () => run(() => client.close(ticket.value!.id))

async function remove() {
	if (!ticket.value) return
	busy.value = true
	try {
		const res = await client.remove(ticket.value.id)
		confirmDelete.value = false
		notify.success(res.message ?? tr('ui.deleted', 'Deleted'))
		emit('deleted', ticket.value.id)
		const to = props.afterDelete ?? props.backLink
		if (to) navigate(to)
	} catch (err) {
		fail(err)
	} finally {
		busy.value = false
	}
}

// ---- Timeline presentation -------------------------------------------------

const messages = computed<TicketMessage[]>(() => ticket.value?.messages ?? [])

const when = (value: string) => formatRelative(value, config.locale) ?? formatDateFull(value, config.locale)
const whenFull = (value: string) => formatDateFull(value, config.locale)

const author = (m: TicketMessage) => {
	if (m.is_mine) return tr('tickets.you', 'You')
	// An owner sees "Support · Lana"; an agent sees the requester's (or colleague's) name.
	if (m.side === 'agent' && !isAgent.value) {
		return m.sender?.name ? `${tr('tickets.support', 'Support')} · ${m.sender.name}` : tr('tickets.support', 'Support')
	}
	return m.sender?.name ?? m.sender?.kind_label ?? ''
}

const statusLine = (m: TicketMessage) => {
	const to = meta.value?.statuses.find((s) => s.value === m.event?.to)?.label ?? m.event?.to_label ?? m.event?.to ?? ''
	const line = tr('tickets.status_changed', 'Status changed to {status}').replace('{status}', to)
	return m.sender?.name && !m.is_mine ? `${m.sender.name} — ${line}` : line
}

const voiceName = (code?: string) => ({ en: 'English', ar: 'العربية', ku: 'کوردی' } as Record<string, string>)[code ?? ''] ?? code ?? ''

const ownerLink = computed(() => safeTicketLink(ticket.value?.owner?.url))
const relatedLink = computed(() => safeTicketLink(ticket.value?.related?.url))

const go = (href: string | null) => href && navigate(href)
</script>

<template>
  <section class="dui-ticket-thread space-y-4">
    <button
      v-if="backLink"
      type="button"
      class="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 transition hover:text-primary"
      @click="navigate(backLink)">
      <ArrowLeft class="h-4 w-4 rtl:rotate-180" />
      {{ tr('tickets.back', 'All tickets') }}
    </button>

    <div
      v-if="loading"
      class="space-y-3"
      aria-busy="true">
      <div class="h-28 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/5" />
      <div class="h-64 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/5" />
    </div>

    <p
      v-else-if="notFound || !ticket"
      class="rounded-2xl border border-dashed border-gray-300 px-6 py-16 text-center text-sm text-gray-500 dark:border-white/10">
      {{ tr('tickets.not_found', 'Ticket not found.') }}
    </p>

    <template v-else>
      <!-- Header -->
      <header class="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-gray-800">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <p
              class="text-xs font-semibold text-gray-400"
              dir="ltr">
              {{ ticket.reference }}
            </p>
            <h1
              class="mt-0.5 break-words text-lg font-bold text-gray-900 dark:text-white"
              dir="auto">
              {{ ticket.subject }}
            </h1>
            <div class="mt-2 flex flex-wrap items-center gap-2">
              <TicketBadge
                :value="ticket.status"
                :label="ticket.status_label"
                :options="meta?.statuses" />
              <TicketBadge
                :value="ticket.priority"
                :label="ticket.priority_label"
                :options="meta?.priorities" />
              <TicketBadge
                :value="ticket.category"
                :label="ticket.category_label" />
              <span
                v-if="ticket.sla?.state_label"
                class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                :style="slaStyle"
                :title="slaDue ? `${tr('tickets.sla_due', 'Due')}: ${slaDue}` : ''">
                {{ tr('tickets.sla', 'SLA') }} · {{ ticket.sla.state_label }}<template v-if="slaDue"> · {{ slaDue }}</template>
              </span>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            <button
              v-if="can.can_close"
              type="button"
              class="ui-btn ui-btn--secondary ui-btn--sm inline-flex items-center gap-1.5"
              :disabled="busy"
              @click="close">
              <CheckCircle2 class="h-4 w-4" />
              {{ tr('tickets.close', 'Close ticket') }}
            </button>

            <template v-if="can.can_update && meta">
              <select
                class="ui-input !w-auto !py-1.5 text-xs"
                :value="ticket.status"
                :disabled="busy"
                :aria-label="tr('tickets.status', 'Status')"
                @change="triage({ status: ($event.target as HTMLSelectElement).value })">
                <option
                  v-for="s in meta.statuses"
                  :key="s.value"
                  :value="s.value">
                  {{ s.label }}
                </option>
              </select>
              <select
                class="ui-input !w-auto !py-1.5 text-xs"
                :value="ticket.priority"
                :disabled="busy"
                :aria-label="tr('tickets.priority', 'Priority')"
                @change="triage({ priority: ($event.target as HTMLSelectElement).value })">
                <option
                  v-for="p in meta.priorities"
                  :key="p.value"
                  :value="p.value">
                  {{ p.label }}
                </option>
              </select>
              <select
                v-if="meta.categories.length > 1"
                class="ui-input !w-auto !py-1.5 text-xs"
                :value="ticket.category"
                :disabled="busy"
                :aria-label="tr('tickets.category', 'Category')"
                @change="triage({ category: ($event.target as HTMLSelectElement).value })">
                <option
                  v-for="c in meta.categories"
                  :key="c.value"
                  :value="c.value">
                  {{ c.label }}
                </option>
              </select>
              <button
                type="button"
                class="ui-btn ui-btn--secondary ui-btn--sm inline-flex items-center gap-1.5"
                :disabled="busy"
                @click="triage({ assignee: ticket.assignee?.is_me ? null : 'me' })">
                <UserMinus
                  v-if="ticket.assignee?.is_me"
                  class="h-4 w-4" />
                <UserCheck
                  v-else
                  class="h-4 w-4" />
                {{ ticket.assignee?.is_me ? tr('tickets.unassign', 'Unassign') : tr('tickets.assign_me', 'Assign to me') }}
              </button>
            </template>

            <button
              v-if="can.can_delete"
              type="button"
              class="ui-btn ui-btn--danger ui-btn--sm inline-flex items-center"
              :disabled="busy"
              :aria-label="tr('ui.delete', 'Delete')"
              :title="tr('ui.delete', 'Delete')"
              @click="confirmDelete = true">
              <Trash2 class="h-4 w-4" />
            </button>
          </div>
        </div>

        <dl class="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
          <div v-if="isAgent && ticket.owner?.name">
            <dt class="inline">
              {{ ticket.owner.kind_label ?? tr('tickets.requester', 'Requester') }}:
            </dt>
            <dd class="inline font-medium text-gray-700 dark:text-gray-200">
              <a
                v-if="ownerLink"
                :href="ownerLink"
                class="text-primary hover:underline"
                @click.prevent="go(ownerLink)">{{ ticket.owner.name }}</a>
              <template v-else>
                {{ ticket.owner.name }}
              </template>
            </dd>
          </div>
          <div v-if="ticket.related">
            <dt class="inline">
              <Link2 class="inline h-3 w-3" />
            </dt>
            <dd class="inline font-medium">
              <a
                v-if="relatedLink"
                :href="relatedLink"
                class="text-primary hover:underline"
                dir="ltr"
                @click.prevent="go(relatedLink)">{{ ticket.related.label ?? `#${ticket.related.id}` }}</a>
              <span
                v-else
                dir="ltr">{{ ticket.related.label ?? `#${ticket.related.id}` }}</span>
            </dd>
          </div>
          <div v-if="isAgent">
            <dt class="inline">
              {{ tr('tickets.assignee', 'Assigned to') }}:
            </dt>
            <dd class="inline font-medium text-gray-700 dark:text-gray-200">
              {{ ticket.assignee?.name ?? tr('tickets.unassigned', 'Nobody yet') }}
            </dd>
          </div>
          <div>
            <dt class="inline">
              {{ tr('tickets.opened', 'Opened') }}:
            </dt>
            <dd
              class="inline"
              :title="whenFull(ticket.created_at)">
              {{ when(ticket.created_at) }}
            </dd>
          </div>
        </dl>
      </header>

      <!-- Timeline -->
      <ol
        ref="timeline"
        class="max-h-[60vh] space-y-3 overflow-y-auto rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-gray-800"
        aria-live="polite">
        <li
          v-for="m in messages"
          :key="m.id"
          class="flex"
          :class="m.side === 'system' ? 'justify-center' : m.is_mine ? 'justify-end' : 'justify-start'">
          <p
            v-if="m.side === 'system'"
            class="rounded-full bg-gray-100 px-3 py-1 text-[11px] text-gray-500 dark:bg-white/5 dark:text-gray-400"
            :title="whenFull(m.created_at)">
            {{ statusLine(m) }} · {{ when(m.created_at) }}
          </p>

          <div
            v-else
            class="max-w-[85%] rounded-2xl px-3.5 py-2 text-sm shadow-sm"
            :class="m.is_internal
              ? 'border border-dashed border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100'
              : m.is_mine
                ? 'bg-primary text-white'
                : 'bg-gray-100 text-gray-800 dark:bg-white/10 dark:text-gray-100'">
            <div class="mb-0.5 flex flex-wrap items-center gap-x-2 text-[11px] opacity-80">
              <span class="font-semibold">{{ author(m) }}</span>
              <span
                v-if="m.is_internal"
                class="inline-flex items-center gap-0.5 font-semibold"><Lock class="h-3 w-3" />{{ tr('tickets.internal_note', 'Internal note') }}</span>
              <span :title="whenFull(m.created_at)">{{ when(m.created_at) }}</span>
              <span
                v-if="m.voice?.language"
                class="inline-flex items-center gap-0.5"
                :title="tr('tickets.dictated', 'Dictated')"><Mic class="h-3 w-3" />{{ voiceName(m.voice.language) }}</span>
            </div>
            <p
              class="whitespace-pre-wrap break-words"
              dir="auto">
              {{ m.body }}
            </p>
          </div>
        </li>
      </ol>

      <!-- CSAT: the owner rates; an agent sees the result. -->
      <div
        v-if="ticket.csat && (ticket.csat.can_rate || ticket.csat.rating)"
        class="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-gray-800">
        <template v-if="ticket.csat.can_rate">
          <p class="mb-2 text-sm font-semibold text-gray-900 dark:text-white">
            {{ ticket.csat.rating ? tr('tickets.your_rating', 'Your rating') : tr('tickets.rate_prompt', 'How did we do?') }}
          </p>
          <BaseRating v-model="rating" />
          <textarea
            v-model="ratingComment"
            rows="2"
            maxlength="1000"
            dir="auto"
            :placeholder="tr('tickets.rate_comment', 'Anything to add? (optional)')"
            class="ui-input mt-2 w-full text-sm" />
          <div class="mt-2 flex justify-end">
            <button
              type="button"
              class="ui-btn ui-btn--primary ui-btn--sm"
              :disabled="!rating || rating_busy"
              @click="submitRating">
              {{ tr('tickets.rate_submit', 'Send rating') }}
            </button>
          </div>
        </template>
        <div
          v-else
          class="flex flex-wrap items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
          <span class="font-semibold">{{ tr('tickets.requester_rating', 'Requester\'s rating') }}:</span>
          <StarRating :value="ticket.csat.rating" />
          <span
            v-if="ticket.csat.comment"
            dir="auto">“{{ ticket.csat.comment }}”</span>
        </div>
      </div>

      <p
        v-if="ticket.is_closed && !isAgent"
        class="text-center text-xs text-gray-500 dark:text-gray-400">
        {{ tr('tickets.closed_hint', 'This ticket is closed. Reply to reopen it.') }}
      </p>

      <TicketComposer
        v-if="can.can_reply"
        ref="composer"
        :sending="sending"
        :can-internal="can.can_internal"
        :max-length="meta?.limits.body ?? 5000"
        :voice-settings="voiceSettings"
        @send="onSend" />
    </template>

    <BaseModal
      v-if="confirmDelete"
      :model-value="confirmDelete"
      :title="tr('tickets.delete_title', 'Delete this ticket?')"
      size="sm"
      @update:model-value="confirmDelete = $event">
      <p class="text-sm text-gray-600 dark:text-gray-300">
        {{ tr('tickets.delete_body', 'The whole conversation is deleted for everyone. This cannot be undone.') }}
      </p>
      <template #footer>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="ui-btn ui-btn--secondary ui-btn--sm"
            @click="confirmDelete = false">
            {{ tr('ui.cancel', 'Cancel') }}
          </button>
          <button
            type="button"
            class="ui-btn ui-btn--danger ui-btn--sm"
            :disabled="busy"
            @click="remove">
            {{ tr('ui.delete', 'Delete') }}
          </button>
        </div>
      </template>
    </BaseModal>
  </section>
</template>
