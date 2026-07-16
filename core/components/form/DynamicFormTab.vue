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
</script>

<template>
  <DynamicFormComponent
    :dynamic-form="dynamicForm"
    :locale="locale ?? 'en'">
    <template #custom="slotProps">
      <slot
        name="custom"
        v-bind="slotProps" />
    </template>
  </DynamicFormComponent>
</template>
