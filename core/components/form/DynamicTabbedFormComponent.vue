<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import LucideIcon from '../base/LucideIcon.vue'
import DynamicFormTab from './DynamicFormTab.vue'
import type { ITabbedForm } from '../../types/IDynamicForm'

// Renders a TabbedForm (NUXT_INTEGRATION.md §7): a header + a tab bar whose
// bodies are each a standalone DynamicForm. Mirrors DynamicShowComponent's tab
// chrome so a portal's show and edit pages look consistent.
const props = withDefaults(
  defineProps<{
    tabbedForm: ITabbedForm | null | undefined
    locale?: string
  }>(),
  { locale: 'en' },
)

const tabs = computed(() => props.tabbedForm?.tabs ?? [])
const activeKey = ref<string | null>(null)
const activeTab = computed(
  () => tabs.value.find((t) => t.key === activeKey.value) ?? tabs.value[0],
)

// (Re)select the first tab whenever a new tabbed form loads.
watch(
  () => props.tabbedForm,
  (val) => {
    activeKey.value = val?.tabs?.[0]?.key ?? null
  },
  { immediate: true },
)
</script>

<template>
  <div
    v-if="tabbedForm"
    class="space-y-6">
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

    <!-- Tabs (hidden for a single-tab form) -->
    <nav
      v-if="tabs.length > 1"
      class="flex flex-wrap gap-1 border-b border-gray-200 dark:border-white/10">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        class="-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors"
        :class="tab.key === activeTab?.key
          ? 'border-primary text-primary'
          : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'"
        @click="activeKey = tab.key">
        <LucideIcon
          v-if="tab.icon"
          :name="tab.icon"
          :icon-classes="tab.key === activeTab?.key ? 'text-primary' : 'text-gray-400'"
          class="h-4 w-4" />
        {{ tab.label }}
        <span
          v-if="tab.count != null"
          class="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-bold text-gray-600 dark:bg-white/10 dark:text-gray-300">{{ tab.count }}</span>
      </button>
    </nav>

    <!-- Tab bodies: all kept mounted (v-show) so each tab keeps its own
         independent, unsaved input when the user switches between tabs. -->
    <div>
      <DynamicFormTab
        v-for="tab in tabs"
        v-show="tab.key === activeTab?.key"
        :key="tab.key"
        :form="tab.form"
        :locale="locale">
        <template #custom="slotProps">
          <slot
            name="custom"
            v-bind="slotProps" />
        </template>
      </DynamicFormTab>
    </div>
  </div>
</template>
