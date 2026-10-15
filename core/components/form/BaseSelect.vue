<script setup lang="ts">
import VueMultiselect from 'vue-multiselect'
import {computed, onMounted, ref, watch} from 'vue'
import type {SelectInputOption} from '../../types/SelectInputOption'
import type {ISelectDependency} from '../../types/IDynamicForm'
import { useDynamicUi } from '../../context'

const { http, tr } = useDynamicUi()


interface Props {
	modelValue?: string | number | (string | number)[]
	multiple?: boolean
	required?: boolean
	disabled?: boolean
	readonly?: boolean
	label?: string
	error?: string
	options?: SelectInputOption[] | null
	locale?: string
	apiUrl?: string
	// Cascading-select config (NUXT_INTEGRATION.md §2.2). When present, this
	// select's options depend on `formValues[dep.input]`.
	dependsOn?: ISelectDependency[] | null
	// The whole form's values (keyed by field name), so a cascading select can
	// read the current value of the input(s) it depends on.
	formValues?: Record<string, any>
}

const props = withDefaults(defineProps<Props>(), {
	multiple: false,
	required: false,
	disabled: false,
	readonly: false,
	locale: 'en',
	options: () => [], // ✅ FIX: must be a function when defaulting to an array
	apiUrl: '',
	dependsOn: () => [],
	formValues: () => ({}),
})

const emit = defineEmits<{
	'update:modelValue': [value: string | number | (string | number)[]]
	'searchUpdated': [query: string]
	// The full matched option(s) alongside the raw value emitted above — for
	// consumers that need the label too (e.g. a filter chip showing "Ahmed"
	// instead of the id `1`), which the plain value alone can't carry.
	'optionChange': [option: SelectInputOption | SelectInputOption[] | null]
}>()


watch(() => props.error, val => (errorMessageRef.value = val))

// Visual styling lives in app/assets/admin/css/_selectInput.css; here we only
// flag the error state so the box can switch to a red border.
const inputClasses = computed(() => (errorMessageRef.value ? 'has-error' : ''))

const customLabel = (option: SelectInputOption) => {
	if (!option)
	{
		return ''
	}
	return (
		option.value_translations?.[props.locale] ??
		option.text ??
		String(option.value)
	)
}

const errorMessageRef = ref(props.error || '')

// Match the current value against the loaded options loosely (by string form),
// so a numeric id from the API (e.g. doctor_id: 5) still matches a string option
// value "5". With strict === these mismatch and edit forms render with nothing
const sameValue = (a: any, b: any) =>
	a !== null && a !== undefined && b !== null && b !== undefined &&
	String(a) === String(b)

const selectedOption = computed({
	get() {
		if (props.multiple)
		{
			const selected = Array.isArray(props.modelValue) ? props.modelValue : []
			return localOptions.value?.filter(o =>
				selected.some(v => sameValue(v, o.value))
			)
		}
		else
		{
			// '' is "nothing chosen" — unless the options OFFER '' as a real choice
			// ("Default", "None"), in which case that option is what is selected.
			// Treating it as unset showed the placeholder over a saved "Default".
			if (props.modelValue === '' && localOptions.value?.some(o => o.value === ''))
			{
				return localOptions.value.find(o => o.value === '') ?? null
			}
			if (props.modelValue === null || props.modelValue === undefined || props.modelValue === '')
			{
				return null
			}
			return localOptions.value?.find(o => sameValue(o.value, props.modelValue)) || null
		}
	},
	set(val) {
		if (Array.isArray(val))
		{
			emit(
				'update:modelValue',
				val.map(v => (typeof v === 'object' ? v.value : v))
			)
		}
		else if (val && typeof val === 'object')
		{
			emit('update:modelValue', val.value)
		}
		else
		{
			emit('update:modelValue', val)
		}
	},
})

const handleChange = (val: any) => {

	if (val == null)
	{
		emit('update:modelValue', null)
		emit('optionChange', null)
	}
	else if (Array.isArray(val))
	{
		// multiple mode
		const arr = val.map(item =>
			item && typeof item === 'object' && 'value' in item
				? item.value
				: item
		)
		emit('update:modelValue', arr)
		emit('optionChange', val.filter((item): item is SelectInputOption => item && typeof item === 'object' && 'value' in item))
	}
	else if (typeof val === 'object' && 'value' in val)
	{
		// object mode
		emit('update:modelValue', val.value)
		emit('optionChange', val)
	}
	else
	{
		// primitive mode — no option object available, only the raw value
		emit('update:modelValue', val)
		emit('optionChange', null)
	}

	errorMessageRef.value = ''
}

const localOptions = ref<SelectInputOption[]>(props.options || [])

// Static/local selects supply their options via the `options` prop, which can
// change reactively (e.g. a list derived from a parent select). Keep
// localOptions in sync for them; API-backed selects own localOptions through
// handleSearch instead.
watch(
	() => props.options,
	val => {
		if (!props.apiUrl) {
			localOptions.value = val || []
		}
	},
	{ deep: true }
)

// ---------------------------------------------------------------------------
// Cascading selects (`depends_on`)
// ---------------------------------------------------------------------------
const dependencies = computed(() => props.dependsOn ?? [])
const hasDependencies = computed(() => dependencies.value.length > 0)

const isEmptyValue = (value: any) =>
	value === null ||
	value === undefined ||
	value === '' ||
	(Array.isArray(value) && value.length === 0)

// Every watched parent must have a value before we may query `search_url`.
const dependenciesSatisfied = computed(() =>
	dependencies.value.every(dep => !isEmptyValue(props.formValues?.[dep.input]))
)

// True while a cascading select is still waiting on its parent(s) — render it
// disabled/empty until then.
const waitingForDependencies = computed(
	() => hasDependencies.value && !dependenciesSatisfied.value
)

// Query params carrying each parent's current value. `param` defaults to the
// watched input's own name when the backend omits it.
const dependencyQuery = computed(() => {
	const query: Record<string, any> = {}
	for (const dep of dependencies.value) {
		query[dep.param || dep.input] = props.formValues?.[dep.input]
	}
	return query
})

// Fingerprint of the parents' values so the watcher fires whenever any change.
const dependencyFingerprint = computed(() =>
	dependencies.value.map(dep => props.formValues?.[dep.input]).join('|')
)

function handleSearch(query: string){
	if (!props.apiUrl) {
		return
	}
	// Don't query until every dependency has a value; show an empty list.
	if (waitingForDependencies.value) {
		localOptions.value = []
		return
	}
	http(props.apiUrl, {
		query: { keyword: query, ...dependencyQuery.value }
	}).then(res => {
		localOptions.value = res.data as SelectInputOption[]
	})
}

onMounted(() => {
  handleSearch('')
})

// When any watched parent changes, reset this select's value and re-query the
// (now parent-scoped) options.
watch(dependencyFingerprint, () => {
	if (!hasDependencies.value) {
		return
	}
	emit('update:modelValue', props.multiple ? [] : null)
	errorMessageRef.value = ''
	localOptions.value = []
	if (dependenciesSatisfied.value) {
		handleSearch('')
	}
})

const handleSearchChange = (query: string) => {
  handleSearch(query)
}
</script>

<template>
  <div class="space-y-1 mt-2">
    <label
      v-if="label"
      class="ui-label">
      {{ label }}
      <span
        v-if="required"
        class="text-red-500">*</span>
    </label>

    <section class="relative">
      <VueMultiselect
        v-model="selectedOption"
        :options="localOptions"
        :multiple="multiple"
        :track-by="'value'"
        :custom-label="customLabel"
        :required="required"
        :disabled="disabled || readonly || waitingForDependencies"
        :placeholder="waitingForDependencies ? tr('ui.select_previous', 'Select the previous field first') : tr('ui.select', 'Select')"
        select-label=""
        select-group-label=""
        selected-label=""
        deselect-label=""
        deselect-group-label=""
        :close-on-select="!multiple"
        :clear-on-select="false"
        :searchable="true"
        :class="inputClasses"
        @search-change="handleSearchChange"
        @update:model-value="handleChange"
        @input="handleChange">
        <template #noResult>
          {{ tr('ui.no_results', 'No results found') }}
        </template>
        <template #noOptions>
          {{ tr('ui.list_empty', 'List is empty') }}
        </template>
      </VueMultiselect>

      <p
        v-if="errorMessageRef"
        class="ui-error-text mt-1">
        {{ errorMessageRef }}
      </p>

      <div class="absolute top-2 right-4 text-white">
        <slot name="icon" />
      </div>
    </section>
  </div>
</template>



