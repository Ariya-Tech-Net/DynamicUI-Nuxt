<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import LucideIcon from '../base/LucideIcon.vue'
import BaseButton from './BaseButton.vue'
import DynamicFormTab from './DynamicFormTab.vue'
import RedirectChoiceModal from './RedirectChoiceModal.vue'
import { useDynamicUi } from '../../context'
import { redirectOptions, type IRedirectOption, type ITabbedForm, type RedirectTarget } from '../../types/IDynamicForm'
import { initialTabKey, writeTabHash } from '../../utils/tabHash'
import { backgroundStyle } from '../../utils/background'

// Renders a TabbedForm (NUXT_INTEGRATION.md §7): a header + a tab bar whose
// bodies are each a standalone DynamicForm. Mirrors DynamicShowComponent's tab
// chrome so a portal's show and edit pages look consistent — including the URL
// hash, which is how a show page hands its open tab to this one.
const props = withDefaults(
  defineProps<{
    tabbedForm: ITabbedForm | null | undefined
    locale?: string
  }>(),
  { locale: 'en' },
)

// Any tab's field change, so the outer DynamicFormComponent can re-emit it.
const emit = defineEmits<{ (e: 'input-change', fieldName: string, value: any): void }>()

// Aliased to `t` like the other form components, so every chrome string here
// reads the same way as `t('ui.save')` on a plain form's submit button.
const { navigate, tr: t } = useDynamicUi()

// Optional backdrop for the whole tabbed page (§2.16) — each tab's own form may
// still carry its own, which DynamicFormComponent applies inside the tab body.
const pageBackground = computed(() => backgroundStyle(props.tabbedForm?.background))

const tabs = computed(() => props.tabbedForm?.tabs ?? [])
const activeKey = ref<string | null>(null)
const activeTab = computed(
  () => tabs.value.find((tab) => tab.key === activeKey.value) ?? tabs.value[0],
)

const selectTab = (key: string | null) => {
  activeKey.value = key
  // Keep the hash in step so a reload — or a submit that comes back here —
  // reopens this tab rather than tab #1 (utils/tabHash.ts).
  writeTabHash(key)
}

// ---------------------------------------------------------------------------
// "Save all": submit every tab from one button
// ---------------------------------------------------------------------------

// Per-tab outcome, keyed by tab key. Drives the tick/cross marker on each tab
// header AND which tabs a retry re-sends.
type TabStatus = 'saving' | 'saved' | 'failed'
const statuses = ref<Record<string, TabStatus>>({})
const savingAll = ref(false)

// Child handles, collected through the v-for function ref. Deliberately a plain
// object, not a ref: nothing renders from it, we only call `submit()` on it.
interface TabHandle {
  submit: () => Promise<boolean>
  dynamicForm: { lastRedirectTarget: { value: RedirectTarget | null } }
}
const tabHandles: Record<string, TabHandle | null> = {}
const setTabHandle = (key: string, el: unknown) => {
  tabHandles[key] = (el as TabHandle | null) ?? null
}

// The batch button is server-controlled and ON by default: only an explicit
// `saveAll: false` hides it, so a backend that predates the flag still gets it.
// A single-tab form never shows it — that tab's own submit button already is it.
const showSaveAll = computed(
  () => tabs.value.length > 1 && props.tabbedForm?.saveAll !== false,
)

const savedCount = computed(
  () => tabs.value.filter((tab) => statuses.value[tab.key] === 'saved').length,
)
const hasFailure = computed(() =>
  tabs.value.some((tab) => statuses.value[tab.key] === 'failed'),
)

// A list-valued `redirectTo` (§2.15) reached through "Save all" — the picker is
// rendered here rather than by a tab body, since the batch owns the navigation.
const pendingChoices = ref<IRedirectOption[] | null>(null)

/**
 * Every tab is in. Each tab's form carries its OWN destination, so honour the
 * first tab that declares one — the tabs of a single page normally share it, and
 * picking per-tab would be ambiguous after a batch save.
 *
 * `lastRedirectTarget` first, so a `redirect_to` the SERVER returned for that tab
 * wins over the schema's `redirectTo`, exactly as it does for a single submit.
 */
const redirectAfterSaveAll = () => {
  for (const tab of tabs.value) {
    const to =
      tabHandles[tab.key]?.dynamicForm?.lastRedirectTarget?.value ?? tab.form?.redirectTo
    const options = redirectOptions(to)
    if (options) {
      pendingChoices.value = options
      return
    }
    if (typeof to === 'string' && to) {
      navigate(to)
      return
    }
  }
}

const chooseRedirect = (url: string | null) => {
  pendingChoices.value = null
  if (url) navigate(url)
}

/**
 * Submit every tab that hasn't already gone through. Sequential rather than
 * parallel on purpose: tabs of one page often depend on each other (tab 1
 * creates the row the others attach to), and a serial run makes the ticks
 * appear in an order the user can follow.
 *
 * A tab already marked `saved` is SKIPPED — so after a partial failure the
 * second click only sends what's still missing, instead of re-POSTing a saved
 * tab and duplicating its record.
 */
const saveAll = async () => {
  if (savingAll.value) return
  savingAll.value = true
  try {
    for (const tab of tabs.value) {
      if (statuses.value[tab.key] === 'saved') continue
      statuses.value[tab.key] = 'saving'
      const ok = (await tabHandles[tab.key]?.submit()) === true
      statuses.value[tab.key] = ok ? 'saved' : 'failed'
    }
  }
  finally {
    savingAll.value = false
  }

  // Something didn't go through: open the first offending tab so its inline
  // errors are on screen, and leave the markers up as a record of what's done.
  const failed = tabs.value.find((tab) => statuses.value[tab.key] === 'failed')
  if (failed) {
    selectTab(failed.key)
    return
  }
  redirectAfterSaveAll()
}

// (Re)select the tab named in the URL hash whenever a new tabbed form loads —
// that's how "Edit" from a show page lands on the tab the user was reading
// (utils/tabHash.ts) — falling back to the first tab. A fresh form also clears
// the save markers: they describe the previous payload, not this one.
watch(
  () => props.tabbedForm,
  (val) => {
    activeKey.value = initialTabKey(val?.tabs ?? [])
    statuses.value = {}
  },
  { immediate: true },
)
</script>

<template>
  <div
    v-if="tabbedForm"
    class="space-y-6"
    :class="pageBackground ? 'rounded-2xl p-4 sm:p-6' : ''"
    :style="pageBackground">
    <!-- Header -->
    <header
      v-if="tabbedForm.title || tabbedForm.icon"
      class="flex items-center gap-4">
      <div
        v-if="tabbedForm.icon"
        class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <LucideIcon
          :name="tabbedForm.icon"
          class="h-7 w-7" />
      </div>
      <div>
        <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white">
          {{ tabbedForm.title }}
        </h1>
        <p
          v-if="tabbedForm.subtitle"
          class="text-sm text-gray-500 dark:text-gray-400">
          {{ tabbedForm.subtitle }}
        </p>
      </div>
    </header>

    <!-- Tab bar + "Save all" (both hidden for a single-tab form: one tab already
         has its own submit button, so a batch button would just duplicate it). -->
    <div
      v-if="tabs.length > 1"
      class="flex flex-wrap items-end justify-between gap-3 border-b border-gray-200 dark:border-white/10">
      <nav class="flex flex-wrap gap-1">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          class="-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors"
          :class="tab.key === activeTab?.key
            ? 'border-primary text-primary'
            : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'"
          @click="selectTab(tab.key)">
          <LucideIcon
            v-if="tab.icon"
            :name="tab.icon"
            :icon-classes="tab.key === activeTab?.key ? 'text-primary' : 'text-gray-400'"
            class="h-4 w-4" />
          {{ tab.label }}
          <span
            v-if="tab.count != null"
            class="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-bold text-gray-600 dark:bg-white/10 dark:text-gray-300">{{ tab.count }}</span>

          <!-- Save-all outcome for this tab: tick = stored (and skipped on a
               retry), cross = still needs fixing, spinner = in flight. -->
          <LucideIcon
            v-if="statuses[tab.key] === 'saved'"
            name="CircleCheck"
            icon-classes="text-emerald-500"
            class="h-4 w-4"
            :aria-label="t('ui.saved')" />
          <LucideIcon
            v-else-if="statuses[tab.key] === 'failed'"
            name="CircleX"
            icon-classes="text-red-500"
            class="h-4 w-4"
            :aria-label="t('ui.save_failed')" />
          <LucideIcon
            v-else-if="statuses[tab.key] === 'saving'"
            name="LoaderCircle"
            icon-classes="text-primary"
            class="h-4 w-4 animate-spin" />
        </button>
      </nav>

      <div
        v-if="showSaveAll"
        class="flex items-center gap-3 pb-2">
        <p
          v-if="savedCount > 0"
          class="text-xs font-semibold"
          :class="hasFailure ? 'text-red-500' : 'text-emerald-500'">
          {{ savedCount }}/{{ tabs.length }}
        </p>
        <BaseButton
          variant="primary"
          size="sm"
          :title="t('ui.save_all')"
          :is-loading="savingAll"
          :disabled="savingAll"
          @click="saveAll" />
      </div>
    </div>

    <!-- Tab bodies: all kept mounted (v-show) so each tab keeps its own
         independent, unsaved input when the user switches between tabs — and so
         "Save all" can submit a tab that was never opened. -->
    <div>
      <DynamicFormTab
        v-for="tab in tabs"
        v-show="tab.key === activeTab?.key"
        :key="tab.key"
        :ref="(el) => setTabHandle(tab.key, el)"
        :form="tab.form"
        :locale="locale"
        @saved="statuses[tab.key] = 'saved'"
        @input-change="(name: string, value: any) => emit('input-change', name, value)">
        <template
        v-if="$slots.custom"
        #custom="slotProps">
          <slot
            name="custom"
            v-bind="slotProps" />
        </template>
      </DynamicFormTab>
    </div>

    <!-- Destination prompt after a full "Save all" (§2.15). -->
    <RedirectChoiceModal
      v-if="pendingChoices"
      :options="pendingChoices"
      @choose="chooseRedirect" />
  </div>
</template>
