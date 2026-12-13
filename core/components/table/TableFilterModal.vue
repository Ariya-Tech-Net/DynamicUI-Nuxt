<script setup lang="ts">
import {computed, ref, unref} from 'vue'
import BaseModal from '../base/BaseModal.vue'
import type {AllowedSearchMethod, ITableColumns, TableColumn} from '../../types/SearchableTable'
import BaseInput from '../form/BaseInput.vue'
import {BadgePlusIcon, DeleteIcon} from "lucide-vue-next"
import BaseButton from '../form/BaseButton.vue'
import BaseSelect from '../form/BaseSelect.vue'
import type {ColumnFilter} from '../../composables/useTableData'
import type {SelectInputOption} from '../../types/SelectInputOption'
import { useDynamicUi } from '../../context'

const { tr } = useDynamicUi()

const props = defineProps<{
	tableColumns?: ITableColumns;
	isOpen?: boolean
	title?: string,
	currentFilters: ColumnFilter[] | null
}>()
const emit = defineEmits(['close', 'updateFilters'])

const filterableColumns = computed<TableColumn[]>(() => {
	if (!props.tableColumns || !props.tableColumns.columns)
	{
		return [] as TableColumn[]
	}
	return Object.values(props.tableColumns.columns).filter(
		(c): c is TableColumn => !!c.searchable
	)
})

const filterableColumnsOptions = computed(() => {
	let result = [{
		text: tr('filters.select_field', 'Select field'),
		value: '',
	}]
	result.push(...filterableColumns.value.map((filterableColumn) => ({
		text: filterableColumn.display_name,
		value: filterableColumn.search_key,
	})))
	return result

})

const filters = ref<ColumnFilter[]>([...(unref(props.currentFilters) || [])])

const addFilter = () => filters.value.push({column: '', method: null, value: ''})
const removeFilter = (i: number) => filters.value.splice(i, 1)

// Changing a row's column must drop its method/value — they belong to the
// previous column's allowedSearchMethods/allowed_values and can be invalid
// for the new one (stale method silently sent to the backend, or a value
// input left showing the wrong control).
const setColumn = (filter: ColumnFilter, column: string) => {
	filter.column = column
	filter.method = lockedMethod(column) as AllowedSearchMethod
	filter.value = ''
	filter.valueLabel = null
}

// Selecting a value from a static or table-backed BaseSelect only hands back
// the raw id (setColumn above lost the row's own record). Capture the picked
// option's text alongside it so the chip in PageTitle can show "Ahmed"
// instead of "1" (BaseSelect's `optionChange` carries the option(s) it just
// matched, in the same shape as the value it emits).
const setFilterLabel = (filter: ColumnFilter, option: SelectInputOption | SelectInputOption[] | null) => {
	filter.valueLabel = Array.isArray(option)
		? option.map((o) => o.text).join(', ') || null
		: option?.text ?? null
}

const applyFilters = () => {
	// Only complete rows leave this modal. The modal seeds a blank starter row
	// when it opens with nothing set, and `addFilter` adds more — so applying
	// without filling one in used to emit `{column: '', method: null, value: ''}`
	// as a real filter. That reached the host's query untouched, and PageTitle
	// rendered a chip reading "filters.methods.null" for it.
	//
	// `value` is NOT required: a method like "is empty" is a complete filter with
	// an empty value box. A row is meaningless only without a column or a method.
	emit('updateFilters', filters.value.filter((f) => f.column && f.method))
	emit('close')
}

// Empty every row and apply immediately — the one-click way to drop all
// active filters, rather than removing rows one at a time then applying.
const clearAllFilters = () => {
	filters.value = []
	emit('updateFilters', [])
	emit('close')
}

const getColumn = (searchKey: string) =>
	filterableColumns.value.find((c) => c.search_key === searchKey)

// A boolean column (`TableColumn::boolean()` / `toggle()`) has two possible values,
// so its value box is a True / False select rather than free text. The values are
// "1" / "0": the server validates a boolean filter with Laravel's `boolean` rule,
// which refuses the strings "true" / "false".
const isBooleanColumn = (columnKey: string) => getColumn(columnKey)?.type === 'boolean'

const booleanOptions = computed<SelectInputOption[]>(() => [
	{ text: tr('filters.true', 'True'), value: '1' },
	{ text: tr('filters.false', 'False'), value: '0' },
])

// When the value is picked from a list (a select's static or table-backed options,
// or a boolean's True / False) the only comparison that means anything is
// "equals" — "contains" or "higher than" against an id is noise. So such a column
// gets "equals" chosen for it and the method box is locked, saving a pointless
// click. Same for any column offering just one method. Returns null (pick it
// yourself) when "equals" is not among the column's methods.
function lockedMethod(columnKey: string): AllowedSearchMethod | null {
	const col = getColumn(columnKey)
	const methods = col?.allowedSearchMethods ?? []
	if (methods.length === 1) return methods[0]
	const picked = isBooleanColumn(columnKey) || !!col?.allowed_values?.type
	return picked && methods.includes('equals') ? 'equals' : null
}

function getMethodOptions(columnKey: string) {
	const col = getColumn(columnKey)
	const methodOptions = col?.allowedSearchMethods?.map((method) => ({
		// Translate the operator label (equals/contains/…), falling back to the raw
		// method string when a locale key isn't defined.
		text: tr(`filters.methods.${method}`, method),
		value: method,
	})) || []
	return methodOptions
}

onMounted(()=>{
	// Seed one blank row only when there's nothing to show yet — the modal
	// remounts (v-if) every time it's reopened, so unconditionally adding a
	// row here was stacking an extra blank filter on top of the existing
	// ones each time.
	if (!filters.value.length)
	{
		addFilter()
	}
})

</script>

<template>
  <BaseModal
    :is-open="isOpen"
    :title="title"
    :scroll-body="false"
    @close="$emit('close')">
    <div class="space-y-3">
      <div
        v-for="(filter, i) in filters"
        :key="i"
        class="flex flex-wrap items-end gap-3 rounded-xl border border-gray-100 p-4 dark:border-white/10">
        <BaseSelect
          :model-value="filter.column"
          class="min-w-[11rem] flex-1"
          :label="tr('filters.field', 'Field')"
          :placeholder="tr('filters.select_field', 'Select field')"
          :options="filterableColumnsOptions"
          @update:model-value="(v) => setColumn(filter, v as string)" />
        <BaseSelect
          v-if="filter.column"
          v-model="filter.method"
          class="min-w-[10rem] flex-1"
          :disabled="!!lockedMethod(filter.column)"
          :label="tr('filters.method', 'Method')"
          :options="getMethodOptions(filter.column)" />
        <template v-if="filter.method">
          <BaseSelect
            v-if="getColumn(filter.column)?.allowed_values?.type === 'static'"
            v-model="filter.value"
            class="min-w-[11rem] flex-1"
            :label="tr('filters.value', 'Value')"
            :placeholder="tr('filters.select_value', 'Select value')"
            :options="getColumn(filter.column)?.allowed_values.options"
            @option-change="(opt) => setFilterLabel(filter, opt)" />
          <BaseSelect
            v-else-if="isBooleanColumn(filter.column)"
            v-model="filter.value"
            class="min-w-[11rem] flex-1"
            :label="getColumn(filter.column)?.display_name || tr('filters.value', 'Value')"
            :placeholder="tr('filters.select_value', 'Select value')"
            :options="booleanOptions"
            @option-change="(opt) => setFilterLabel(filter, opt)" />
          <BaseSelect
            v-else-if="getColumn(filter.column)?.allowed_values?.type === 'table'"
            v-model="filter.value"
            class="min-w-[11rem] flex-1"
            :label="tr('filters.value', 'Value')"
            :placeholder="tr('filters.select_value', 'Select value')"
            :api-url="getColumn(filter.column)?.allowed_values.search_url"
            @option-change="(opt) => setFilterLabel(filter, opt)" />
          <BaseInput
            v-else
            v-model="filter.value"
            class="min-w-[11rem] flex-1"
            :type="getColumn(filter.column)?.type === 'number' ? 'number' : 'text'"
            :label="getColumn(filter.column)?.display_name || tr('filters.value', 'Value')"
            :placeholder="tr('filters.enter', 'Enter') + ' ' + (getColumn(filter.column)?.display_name || tr('filters.value', 'value'))" />
        </template>
        <button
          type="button"
          :aria-label="tr('filters.remove', 'Remove filter')"
          class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-red-200 text-red-500 transition-colors hover:bg-red-50 dark:border-red-500/40 dark:text-red-400 dark:hover:bg-red-500/10"
          @click="removeFilter(i)">
          <DeleteIcon class="h-5 w-5" />
        </button>
      </div>
    </div>

    <!-- ADD / CLEAR / APPLY BUTTONS -->
    <template #footer>
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <BaseButton
            variant="primary"
            @click="addFilter">
            <span class="flex items-center gap-1">
              <BadgePlusIcon class="h-5 w-5" />
              {{ tr('filters.add', 'Add filter') }}
            </span>
          </BaseButton>
          <BaseButton
            v-if="filters.length"
            variant="danger"
            @click="clearAllFilters">
            {{ tr('filters.clear', 'Clear filters') }}
          </BaseButton>
        </div>
        <BaseButton
          variant="success"
          @click="applyFilters">
          {{ tr('filters.apply', 'Apply filters') }}
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
