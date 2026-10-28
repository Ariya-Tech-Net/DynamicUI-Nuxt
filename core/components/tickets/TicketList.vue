<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { LifeBuoy, Plus, MessageSquare, LoaderCircle } from 'lucide-vue-next'
import { useDynamicUi } from '../../context'
import { useTicketsApi } from '../../composables/useTicketsApi'
import TicketBadge from './TicketBadge.vue'
import type { Ticket, TicketMeta } from '../../types/DynamicTicket'

/**
 * An OWNER's ticket inbox — "my tickets" — for any owner portal (§16). Fetches
 * its own data from the portal's base path:
 *
 *     <TicketList api="customer/tickets" link="/tickets/:id" create-link="/tickets/new" />
 *
 * `link` / `createLink` make it navigate on its own; without them it only emits
 * `open` / `create`, for a host that opens the thread in a drawer or modal.
 */
const props = withDefaults(defineProps<{
	api: string
	/** Thread path template, `:id` replaced. */
	link?: string | null
	createLink?: string | null
	title?: string | null
	/** Hide the title row (the host draws its own header). */
	bare?: boolean
}>(), {
	link: null,
	createLink: null,
	title: null,
	bare: false,
})

const emit = defineEmits<{ open: [ticket: Ticket]; create: [] }>()

const { tr, formatDate, navigate, notify } = useDynamicUi()
const client = useTicketsApi(props.api)

const meta = ref<TicketMeta | null>(null)
const tickets = ref<Ticket[]>([])
const page = ref(1)
const lastPage = ref(1)
const loading = ref(true)
const loadingMore = ref(false)
const filter = ref<'active' | 'all' | 'resolved' | 'closed'>('active')

const FILTERS = computed(() => [
	{ key: 'active', label: tr('tickets.filter_active', 'Active') },
	{ key: 'all', label: tr('tickets.filter_all', 'All') },
	{ key: 'resolved', label: meta.value?.statuses.find((s) => s.value === 'resolved')?.label ?? tr('tickets.status_resolved', 'Resolved') },
	{ key: 'closed', label: meta.value?.statuses.find((s) => s.value === 'closed')?.label ?? tr('tickets.status_closed', 'Closed') },
] as const)

async function load(more = false) {
	more ? (loadingMore.value = true) : (loading.value = true)
	try {
		const next = more ? page.value + 1 : 1
		const result = await client.list({ page: next, ...(filter.value === 'all' ? {} : { status: filter.value }) })
		tickets.value = more ? [...tickets.value, ...result.data] : result.data
		page.value = result.current_page
		lastPage.value = result.last_page
	} catch {
		notify.error(tr('ui.error', 'Something went wrong'))
	} finally {
		loading.value = false
		loadingMore.value = false
	}
}

onMounted(async () => {
	client.meta().then((m) => (meta.value = m)).catch(() => {})
	await load()
})
watch(filter, () => load())

const open = (ticket: Ticket) => {
	emit('open', ticket)
	if (props.link) navigate(props.link.replace(':id', encodeURIComponent(ticket.id)))
}
const create = () => {
	emit('create')
	if (props.createLink) navigate(props.createLink)
}

const preview = (ticket: Ticket) => {
	const m = ticket.latest_message
	if (!m) return ''
	return m.is_mine ? `${tr('tickets.you', 'You')}: ${m.body}` : m.body
}

defineExpose({ reload: () => load() })
</script>

<template>
  <section class="dui-tickets space-y-4">
    <div
      v-if="!bare"
      class="flex items-center justify-between gap-3">
      <h1 class="text-xl font-bold text-gray-900 dark:text-white">
        {{ title ?? tr('tickets.title', 'Support tickets') }}
      </h1>
      <button
        type="button"
        class="ui-btn ui-btn--primary ui-btn--sm inline-flex items-center gap-1.5"
        @click="create">
        <Plus class="h-4 w-4" />
        {{ tr('tickets.new', 'New ticket') }}
      </button>
    </div>

    <div
      class="flex gap-2 overflow-x-auto pb-1"
      role="tablist">
      <button
        v-for="f in FILTERS"
        :key="f.key"
        type="button"
        role="tab"
        class="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition"
        :class="filter === f.key
          ? 'bg-primary text-white'
          : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/10 dark:text-gray-300'"
        :aria-selected="filter === f.key"
        @click="filter = f.key">
        {{ f.label }}
      </button>
    </div>

    <ul
      v-if="loading"
      class="space-y-3"
      aria-busy="true">
      <li
        v-for="n in 3"
        :key="n"
        class="h-20 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/5" />
    </ul>

    <div
      v-else-if="!tickets.length"
      class="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-gray-300 px-6 py-16 text-center dark:border-white/10">
      <LifeBuoy class="h-10 w-10 text-gray-300 dark:text-gray-600" />
      <div>
        <p class="font-semibold text-gray-900 dark:text-white">
          {{ tr('tickets.empty', 'No tickets yet') }}
        </p>
        <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {{ tr('tickets.empty_hint', 'Have a problem? Open a ticket and our support team will reply here.') }}
        </p>
      </div>
      <button
        type="button"
        class="ui-btn ui-btn--secondary ui-btn--sm"
        @click="create">
        {{ tr('tickets.new', 'New ticket') }}
      </button>
    </div>

    <ul
      v-else
      class="space-y-3">
      <li
        v-for="ticket in tickets"
        :key="ticket.id">
        <button
          type="button"
          class="w-full rounded-2xl border border-gray-100 bg-white p-4 text-start shadow-sm transition hover:shadow-md dark:border-white/10 dark:bg-gray-800"
          @click="open(ticket)">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <!-- Support answered and it's the owner's turn. -->
                <span
                  v-if="ticket.awaiting === 'owner' && !ticket.is_closed"
                  class="h-2 w-2 shrink-0 rounded-full bg-primary"
                  :title="tr('tickets.new_reply', 'New reply from support')" />
                <p class="truncate font-semibold text-gray-900 dark:text-white">
                  {{ ticket.subject }}
                </p>
              </div>
              <p
                v-if="preview(ticket)"
                class="mt-0.5 truncate text-sm text-gray-500 dark:text-gray-400">
                {{ preview(ticket) }}
              </p>
              <div class="mt-2 flex flex-wrap items-center gap-2">
                <TicketBadge
                  :value="ticket.status"
                  :label="ticket.status_label"
                  :options="meta?.statuses" />
                <TicketBadge
                  :value="ticket.priority"
                  :label="ticket.priority_label"
                  :options="meta?.priorities" />
                <span
                  v-if="ticket.related?.label"
                  class="text-xs text-gray-400"
                  dir="ltr">{{ ticket.related.label }}</span>
              </div>
            </div>
            <div class="flex shrink-0 flex-col items-end gap-1 text-xs text-gray-400">
              <span dir="ltr">{{ ticket.reference }}</span>
              <span v-if="ticket.last_message_at">{{ formatDate(ticket.last_message_at) }}</span>
              <span
                v-if="ticket.messages_count"
                class="inline-flex items-center gap-1"><MessageSquare class="h-3 w-3" />{{ ticket.messages_count }}</span>
            </div>
          </div>
        </button>
      </li>
    </ul>

    <div
      v-if="!loading && page < lastPage"
      class="flex justify-center">
      <button
        type="button"
        class="ui-btn ui-btn--secondary ui-btn--sm inline-flex items-center gap-2"
        :disabled="loadingMore"
        @click="load(true)">
        <LoaderCircle
          v-if="loadingMore"
          class="h-4 w-4 animate-spin" />
        {{ tr('tickets.load_more', 'Load more') }}
      </button>
    </div>
  </section>
</template>
