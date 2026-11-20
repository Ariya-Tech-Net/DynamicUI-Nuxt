<script setup lang="ts">
import { watch } from 'vue'
import DynamicFormComponent from './DynamicFormComponent.vue'
import { useDynamicForm } from '../../composables/useDynamicForm'
import type { IDynamicFormData } from '../../types/IDynamicForm'

// One tab body of a TabbedForm (NUXT_INTEGRATION.md §7). Each tab gets its OWN
// useDynamicForm instance so the tabs are fully independent — submitting one
// never touches another tab's fields, validation or submit state.
const props = defineProps<{
  form: IDynamicFormData
  locale?: string
}>()

const emit = defineEmits<{
  // This tab was saved through its OWN submit button. The parent marks it done
  // so a later "Save all" skips it instead of re-sending an already-stored tab.
  (e: 'saved'): void
  // A field in this tab changed — forwarded so a host listening on the
  // OUTER form (a live preview, a dirty flag) hears every tab.
  (e: 'input-change', fieldName: string, value: any): void
}>()

// useDynamicForm() runs during this child's setup, so its inject() of the
// dynamic-ui services resolves correctly (unlike a per-tab instance created
// lazily after the parent's async fetch).
const dynamicForm = useDynamicForm()
dynamicForm.setFormConfig(props.form)

// Re-seed if the underlying tab form is swapped (e.g. the page re-fetches).
watch(
  () => props.form,
  (form) => form && dynamicForm.setFormConfig(form),
)

/**
 * How the parent's "Save all" button (§7) drives this tab. Two differences from
 * the tab's own submit button:
 *
 *   • `redirect: false` — the batch decides where to go once EVERY tab is in,
 *     otherwise the first saved tab would navigate away mid-run, and
 *   • the outcome comes back as a boolean instead of throwing, so one failing
 *     tab doesn't abort the tabs queued behind it.
 *
 * false also covers "client-side validation blocked it" — submitForm resolves
 * undefined in that case and the field errors are already on screen.
 */
const submit = async (): Promise<boolean> => {
  try {
    return !!(await dynamicForm.submitForm({ redirect: false }))
  }
  catch {
    return false
  }
}

defineExpose({ submit, dynamicForm })
</script>

<template>
  <DynamicFormComponent
    :dynamic-form="dynamicForm"
    :locale="locale ?? 'en'"
    :show-back="false"
    @success="emit('saved')"
    @input-change="(name: string, value: any) => emit('input-change', name, value)">
    <template
        v-if="$slots.custom"
        #custom="slotProps">
      <slot
        name="custom"
        v-bind="slotProps" />
    </template>
  </DynamicFormComponent>
</template>
