<script setup lang="ts">
import BaseModal from '../base/BaseModal.vue'
import BaseButton from './BaseButton.vue'
import LucideIcon from '../base/LucideIcon.vue'
import { useDynamicUi } from '../../context'
import type { IRedirectOption } from '../../types/IDynamicForm'

// Shown after a SUCCESSFUL submit when the form's `redirectTo` is a list of
// destinations instead of a single URL (NUXT_INTEGRATION.md §2.15). The record
// is already saved by the time this opens, so every way out is safe: picking an
// option navigates, and dismissing (the ✕, the backdrop, Esc, or the explicit
// "Stay on this page" button) simply keeps the user where they are.
defineProps<{
  options: IRedirectOption[]
  title?: string
}>()

const emit = defineEmits<{
  // The chosen URL, or null for "stay here".
  (e: 'choose', url: string | null): void
}>()

// Aliased to `t` like the other form components: every chrome string here is a
// plain `ui.*` key, translated by the host's i18n exactly like `t('ui.save')`.
const { tr: t } = useDynamicUi()
</script>

<template>
  <BaseModal
    :model-value="true"
    size="md"
    :title="title ?? t('ui.where_to_next')"
    @close="emit('choose', null)">
    <!-- One destination per row, each spanning the full width: the labels are
         server-supplied and of unpredictable length, so a two-up grid left short
         ones stranded next to wrapped ones. A stack also reads as an ordered
         list of choices, which is what this is. -->
    <div class="flex flex-col gap-2">
      <button
        v-for="(option, i) in options"
        :key="i"
        type="button"
        class="flex w-full items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-start text-sm font-semibold text-gray-700 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary dark:border-white/10 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10"
        @click="emit('choose', option.url)">
        <span
          v-if="option.icon"
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <LucideIcon
            :name="option.icon"
            class="h-4 w-4" />
        </span>
        <span class="truncate">{{ option.name }}</span>
      </button>
    </div>

    <template #footer>
      <div class="flex justify-end">
        <BaseButton
          variant="secondary"
          :title="t('ui.stay_here')"
          @click="emit('choose', null)" />
      </div>
    </template>
  </BaseModal>
</template>
