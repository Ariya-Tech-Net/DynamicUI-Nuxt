<script setup lang="ts">
// `computed` was previously relied on via Nuxt's auto-import, which breaks the
// core/ rule that nothing here may depend on a framework being present.
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import DynamicFormInputComponent from './DynamicFormInput.vue'
import DynamicFormContainer from './DynamicFormContainer.vue'
import TranslatableField from './TranslatableField.vue'
import { groupTranslations } from '../../utils/translationGroups'
import BaseButton from './BaseButton.vue'
import LucideIcon from '../base/LucideIcon.vue'
import { ArrowLeft, Trash2 } from 'lucide-vue-next'
import DynamicDeleteModal from '../table/DynamicDeleteModal.vue'
import RedirectChoiceModal from './RedirectChoiceModal.vue'
import { useDynamicForm } from '../../composables/useDynamicForm'
import BaseErrorMessage from '../base/BaseErrorMessage.vue'
import { useDynamicUi } from '../../context'
import { fillActions, formDeleteAction, isContainer, type IFormFillAction } from '../../types/IDynamicForm'
import { backgroundStyle } from '../../utils/background'

// Lazily imported to break the DynamicFormComponent ↔ DynamicFormTab cycle:
// each tab body of a TabbedForm is itself a DynamicFormComponent.
const DynamicTabbedFormComponent = defineAsyncComponent(
  () => import('./DynamicTabbedFormComponent.vue'),
)

const { tr: t, navigateBack, navigate } = useDynamicUi()

// ----------------------
// Props & emits
// ----------------------
interface Props {
	dynamicForm: ReturnType<typeof useDynamicForm>
	locale?: string
	submitButtonText?: string
	cancelButtonText?: string
	showCancelButton?: boolean
	// Navigate to the form's redirectTo on success (default). Set false when the
	// form is shown in a modal so the host can close + refresh instead.
	redirectOnSuccess?: boolean
	// Hide the form's own title (e.g. when a modal header already shows it).
	hideTitle?: boolean
	// A back arrow before the title, for a create/edit PAGE. Off inside a tabbed
	// form (the tabs' page owns navigation) and in a modal (`redirectOnSuccess:
	// false`), where "back" would leave the page under the dialog.
	showBack?: boolean
}

const props = withDefaults(defineProps<Props>(), {
	locale: 'en',
	submitButtonText: 'Submit',
	cancelButtonText: 'Cancel',
	showCancelButton: true,
	redirectOnSuccess: true,
	hideTitle: false,
	showBack: true,
})

const emit = defineEmits<{
	(e: 'submit', formData: Record<string, any>): void
	(e: 'cancel'): void
	(e: 'input-change', fieldName: string, value: any): void
	// Fired after a successful submit (submitForm resolved with a response).
	(e: 'success', response: any): void
	// Fired after the edit form's delete action (§2.19) succeeded, before navigating away.
	(e: 'deleted'): void
}>()

const formState = computed(() => props.dynamicForm.formState.value)

// Optional form backdrop — a hex colour or an image (§2.16), validated in
// utils/background before it reaches the style attribute. `ui-form-shell` already
// supplies the padding, so unlike the show page nothing extra is needed here.
const formBackground = computed(() =>
	backgroundStyle(props.dynamicForm.dynamicFormData.value?.background),
)

const handleInputChange = (fieldName: string, value: any) => {
	formState.value.formData[fieldName] = value
	delete formState.value.errors[fieldName]
	emit('input-change', fieldName, value)
}

// A map field (§2.3) reports several scalar keys at once (latField + lngField)
// rather than a single value under its own name — merge them into the form data.
const handleFieldsChange = (fields: Record<string, any>) => {
	Object.assign(formState.value.formData, fields)
	Object.keys(fields).forEach((key) => {
		delete formState.value.errors[key]
		emit('input-change', key, fields[key])
	})
}

const handleContainerChange = (containerData: Record<string, any>) => {
	// The container emits the COMPLETE form-data snapshot (with a removed row's
	// keys dropped), so REPLACE rather than Object.assign — merging keeps the
	// deleted row's keys, so it's still submitted in the JSON and never deleted.
	formState.value.formData = containerData
	// Clear errors for the keys present in the new snapshot.
	Object.keys(containerData).forEach(key => {
		delete formState.value.errors[key]
	})
}

// --- Unsaved changes ---------------------------------------------------------
//
// A snapshot of the values as LOADED (and again after each successful save); the
// form is dirty when the current values differ from it. Files are compared by name
// and size — a File serialises to `{}`, which would make every upload look like no
// change at all.
//
// Dirty does two things: the sticky footer says so, and closing or reloading the tab
// asks first (`beforeunload`). An in-app route change is the host router's business —
// core/ cannot import one — so that guard stays with the host.
const serialise = (data: Record<string, any>) =>
	JSON.stringify(data ?? {}, (_k, v) =>
		typeof File !== 'undefined' && v instanceof File ? `file:${v.name}:${v.size}` : v)
const savedSnapshot = ref<string | null>(null)
const takeSnapshot = () => { savedSnapshot.value = serialise(formState.value.formData) }
watch(
	() => props.dynamicForm.dynamicFormData.value,
	() => nextTick(takeSnapshot),
	{ immediate: true },
)
const isDirty = computed(() =>
	savedSnapshot.value !== null && serialise(formState.value.formData) !== savedSnapshot.value)

const onBeforeUnload = (event: BeforeUnloadEvent) => {
	if (!isDirty.value || formState.value.isSubmitting) return
	event.preventDefault()
	// Legacy browsers only show the prompt when returnValue is set.
	event.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', onBeforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))

const handleSubmit = async () => {
	try {
		// submitForm resolves with the response on success, or undefined/null when
		// validation fails or the form isn't loaded — only signal success on a value.
		const response = await props.dynamicForm.submitForm({ redirect: props.redirectOnSuccess })
		if (response) {
			// Saved: what is on screen IS the stored state now.
			takeSnapshot()
			emit('success', response)
		}
	} catch (error) {
		console.error('Form submission error:', error)
	} finally {
		formState.value.isSubmitting = false
	}
}

const handleCancel = () => emit('cancel')

// ----------------------
// Header: title + buttons
// ----------------------

// The fill actions the server declared (§2.18), already filtered for usable entries.
const actions = computed(() => fillActions(props.dynamicForm.dynamicFormData.value))

// One request at a time: a fill landing mid-submit would change what was just sent,
// and a submit mid-fill would save the half-filled form.
const busy = computed(() => formState.value.isSubmitting || (props.dynamicForm.fillingAction?.value ?? null) !== null)

// The submit sits in the header as well as at the foot, so a long form can be saved
// without scrolling to the end of it. Not in a modal (`hideTitle`): there the form is
// short and the modal's own header is the title row.
const showHeader = computed(() => !props.hideTitle && !!props.dynamicForm.dynamicFormData.value?.submitLink)

const handleFill = (action: IFormFillAction) => props.dynamicForm.runFillAction(action)

// "Delete" on an edit form (§2.19): the shared confirm modal sends the DELETE, then
// we leave the page — the record it edits is gone. Its own redirectTo, else the
// form's when that is one URL, else back. A full URL on this origin becomes a path
// so the host router handles it rather than a page load.
const deleteAction = computed(() => formDeleteAction(props.dynamicForm.dynamicFormData.value))
const isDeleteOpen = ref(false)
const toInternal = (link: string): string => {
	if (typeof window === 'undefined') return link
	try {
		const url = new URL(link, window.location.origin)
		return url.origin === window.location.origin ? url.pathname + url.search + url.hash : link
	} catch {
		return link
	}
}
const onDeleted = () => {
	isDeleteOpen.value = false
	// Nothing left to lose: don't let the unsaved-changes prompt block leaving.
	savedSnapshot.value = null
	emit('deleted')
	const own = props.dynamicForm.dynamicFormData.value?.redirectTo
	const to = deleteAction.value?.redirectTo ?? (typeof own === 'string' && own !== '' ? own : null)
	if (to) navigate(toInternal(to))
	else navigateBack()
}


</script>

<template>
  <!-- A `…/form` endpoint may return a TabbedForm (detected via `data.tabs`)
       instead of a single DynamicForm — render the tabbed chrome in that case,
       where each tab body is its own independent form (NUXT_INTEGRATION.md §7). -->
  <DynamicTabbedFormComponent
    v-if="dynamicForm.tabbedFormData.value"
    :tabbed-form="dynamicForm.tabbedFormData.value"
    :locale="locale"
    @input-change="(name: string, value: any) => emit('input-change', name, value)">
    <!-- Keep forwarding the host's #custom slot down the tabbed branch: each tab
         body is its own DynamicFormComponent, so a `custom` field inside a tab
         only renders if the slot survives the whole hop down (§2.13). -->
    <template
        v-if="$slots.custom"
        #custom="slotProps">
      <slot
        name="custom"
        v-bind="slotProps" />
    </template>
  </DynamicTabbedFormComponent>
  <main
    v-else
    class="ui-form-shell"
    :style="formBackground">
    <!-- The title row: the form's title, then its fill actions (§2.18) and a second
         submit. Shown even without a title, so a long untitled form still has its
         save button at the top. -->
    <div
      v-if="showHeader"
      class="ui-form-title flex flex-wrap items-center justify-between gap-3">
      <div class="flex min-w-0 items-center gap-2">
        <button
          v-if="showBack && redirectOnSuccess"
          type="button"
          class="dui-back-btn ui-tip"
          :aria-label="t('ui.back', 'Back')"
          :data-tip="t('ui.back', 'Back')"
          @click="navigateBack()">
          <ArrowLeft class="h-4 w-4 rtl:rotate-180" />
        </button>
        <p
          class="min-w-0"
          v-text="dynamicForm.dynamicFormData.value?.formTitle" />
      </div>
      <div class="ms-auto flex flex-wrap items-center gap-2">
        <BaseButton
          v-if="deleteAction"
          variant="danger"
          size="sm"
          type="button"
          :title="deleteAction.label ?? t('ui.delete', 'Delete')"
          :disabled="busy"
          @click="isDeleteOpen = true">
          <Trash2 class="order-first me-1.5 h-4 w-4" />
        </BaseButton>
        <BaseButton
          v-for="action in actions"
          :key="action.url"
          variant="secondary"
          size="sm"
          type="button"
          :title="action.label"
          :is-loading="dynamicForm.fillingAction?.value === action.url"
          :disabled="busy"
          @click="handleFill(action)">
          <!-- `order-first`: the button lays its default slot after the label. -->
          <LucideIcon
            v-if="action.icon && dynamicForm.fillingAction?.value !== action.url"
            :name="action.icon"
            class="order-first me-1.5 h-4 w-4" />
        </BaseButton>
        <BaseButton
          variant="primary"
          size="sm"
          type="button"
          :title="dynamicForm.dynamicFormData.value?.actionButtonTitle ?? t('ui.save')"
          :is-loading="formState.isSubmitting"
          :disabled="busy"
          @click="handleSubmit" />
      </div>
    </div>

    <BaseErrorMessage
      v-if="Object.keys(formState.errors).length > 0"
      class="px-3 pb-3 !mt-0 sm:px-5"
      :errors="formState.errors"
      :message="formState.errors?.general ?? 'Please fix the following errors:'" />

    <form
      v-if="dynamicForm.dynamicFormData.value?.submitLink"
      class="px-3 pb-3 sm:px-5"
      :action="dynamicForm.dynamicFormData.value?.submitLink"
      :method="dynamicForm.dynamicFormData.value?.formMethod"
      @submit.prevent="handleSubmit">
      <div class=" grid lg:grid-cols-2 gap-5">
        <!-- Translated siblings (`name_translations[ar|en|…]`) fold into ONE field with
             language tabs — utils/translationGroups. Everything else renders as before. -->
        <template
          v-for="item in groupTranslations(dynamicForm.dynamicFormData.value.inputs)"
          :key="item.kind === 'input' ? item.input.name : `tr:${item.base}`">
          <div
            v-if="item.kind === 'translations'"
            class="col-span-2 min-w-0"
            :class="item.members.some((m) => (m.input.colSpan ?? 1) >= 2) ? 'lg:col-span-2' : 'lg:col-span-1'">
            <TranslatableField
              :group="item"
              :form-values="formState.formData"
              :errors="formState.errors"
              :locale="locale"
              @update="(name, value) => handleInputChange(name, value)" />
          </div>
          <template v-else>
            <!-- Render Container -->
            <DynamicFormContainer
              v-if="isContainer(item.input)"
              class="col-span-2"
              :container="item.input"
              :model-value="formState.formData"
              :locale="locale"
              :errors="formState.errors"
              @update:model-value="handleContainerChange" />

            <!-- Render Regular Input in Grid (hidden fields render nothing — their
                 value is still seeded into formData and submitted). Full width on
                 mobile; on lg the field's `colSpan` (1 = half, 2 = full) applies —
                 the grid is lg:grid-cols-2, so this is where colSpan takes effect. -->
            <div
              v-else-if="item.input.type !== 'hidden'"
              class="col-span-2 min-w-0"
              :class="(item.input.colSpan ?? 1) >= 2 ? 'lg:col-span-2' : 'lg:col-span-1'">
              <DynamicFormInputComponent
                :input="item.input"
                :model-value="formState.formData[item.input.name]"
                :form-values="formState.formData"
                :locale="locale"
                :error="formState.errors[item.input.name]"
                @update:model-value="(value) => handleInputChange(item.input.name, value)"
                @update:fields="handleFieldsChange">
                <!-- Forward the host's #custom slot down to the input, so a `custom`
                     field renders the host's component inline at its position (§2.13).
                     The `update` callback flows the value back through the normal
                     change handler, so it submits like any other field. -->
                <template
        v-if="$slots.custom"
        #custom="slotProps">
                  <slot
                    name="custom"
                    v-bind="slotProps" />
                </template>
              </DynamicFormInputComponent>
            </div>
          </template>
        </template>
      </div>

      <!-- `ui-form-actions` carries the divider, so each theme decides whether the
           footer is ruled off (vibrant, laravel) or floats free (material). -->
      <!-- Sticky: on a long form the footer rides the bottom of the viewport, so Save
           is always one click away instead of a scroll to the end. It also carries
           the "unsaved changes" state. -->
      <div class="ui-form-actions dui-form-footer mt-6 flex flex-wrap items-center justify-end gap-3 pt-4 pb-3">
        <span
          v-if="isDirty"
          class="me-auto inline-flex items-center gap-2 text-sm font-medium text-amber-700 dark:text-amber-400"
          role="status">
          <span class="h-2 w-2 rounded-full bg-amber-500" />
          {{ t('ui.unsaved_changes', 'Unsaved changes') }}
        </span>
        <!-- Delete sits first, apart from Save, so it is not hit by mistake. -->
        <BaseButton
          v-if="deleteAction"
          variant="danger"
          type="button"
          :class="isDirty ? '' : 'me-auto'"
          :title="deleteAction.label ?? t('ui.delete', 'Delete')"
          :disabled="busy"
          @click="isDeleteOpen = true">
          <Trash2 class="order-first me-1.5 h-4 w-4" />
        </BaseButton>
        <BaseButton
          v-if="dynamicForm.dynamicFormData.value.cancelButtonTitle"
          variant="secondary"
          type="button"
          :title="cancelButtonText"
          @click="handleCancel" />

        <BaseButton
          variant="primary"
          type="submit"
          :title="dynamicForm.dynamicFormData.value.actionButtonTitle ?? t('ui.save')"
          :is-loading="formState.isSubmitting"
          :progress="formState.uploadProgress"
          :disabled="busy" />
      </div>
    </form>

    <!-- Destination prompt (§2.15): opened INSTEAD of navigating when the saved
         form's `redirectTo` is a list of choices rather than one URL. Only ever
         set when the submit ran with `redirectOnSuccess`, so a modal form (which
         submits with redirect:false) never sees it. -->
    <DynamicDeleteModal
      v-if="deleteAction && isDeleteOpen"
      :is-open="isDeleteOpen"
      :delete-link="deleteAction.url"
      @deleted="onDeleted"
      @close="isDeleteOpen = false" />

    <RedirectChoiceModal
      v-if="dynamicForm.redirectChoices.value"
      :options="dynamicForm.redirectChoices.value"
      @choose="dynamicForm.chooseRedirect" />
  </main>
</template>