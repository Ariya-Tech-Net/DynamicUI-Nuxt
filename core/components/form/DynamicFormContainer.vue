<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from 'vue'
import type { IDynamicFormContainer, IDynamicFormInput } from '../../types/IDynamicForm'
import DynamicFormInputComponent from './DynamicFormInput.vue'
import TranslatableField from './TranslatableField.vue'
import { groupTranslations } from '../../utils/translationGroups'
import { isContainer } from '../../types/IDynamicForm'

interface Props {
	container: IDynamicFormContainer
	modelValue?: Record<string, any>
	locale?: string
	errors?: Record<string, string>
}

const props = withDefaults(defineProps<Props>(), {
	locale: 'en',
	modelValue: () => ({}),
	errors: () => ({})
})

const emit = defineEmits<{
	'update:modelValue': [value: Record<string, any>]
}>()

const isExpanded = ref(props.container.defaultExpanded ?? true)

// A repeatable container's rows are named `<container.name>[i]`, and every field
// inside a row extends that path. All index math is therefore anchored to the
// container's OWN name rather than to the first `[n]` in a field name: once
// repeatable containers nest (§2.4), the first `[n]` belongs to an *ancestor*
// row — in `pricing_tiers[2][features][en][0][value]` it is the tier, not the
// feature — so rewriting it would move the row under a different parent.
const basePath = computed(() => props.container.name)

// The row index this name sits at, relative to this container.
const itemIndexOf = (name: string): number => {
	if (name.startsWith(basePath.value)) {
		const nested = name.slice(basePath.value.length).match(/^\[(\d+)\]/)
		if (nested) return parseInt(nested[1], 10)
	}
	const fallback = name.match(/\[(\d+)\]/)
	return fallback ? parseInt(fallback[1], 10) : 0
}

// Maintain local reactive list of item containers
const localItemContainers = ref<IDynamicFormContainer[]>([])
const isInitialized = ref(false)

// Initialize local containers from props ONCE
const initializeContainers = () => {
	if (isInitialized.value || !props.container.repeatable) {
		return
	}

	const itemContainers = props.container.inputs.filter(input => isContainer(input) && !input.repeatable) as IDynamicFormContainer[]

	if (itemContainers.length > 0) {
		localItemContainers.value = itemContainers
		isInitialized.value = true
	}
}

onMounted(() => {
	initializeContainers()
})

const toggleExpanded = () => {
	if (props.container.collapsible) {
		isExpanded.value = !isExpanded.value
	}
}

// A container whose whole content is ONE translated field (an extra's name in three
// languages) already shows that field's title in its own header — the tabs drop
// theirs rather than print it twice.
const soleTranslationGroup = computed(() => {
	const items = groupTranslations(props.container.inputs as any[])
	return items.length === 1 && items[0].kind === 'translations'
})

const handleInputChange = (inputName: string, value: any) => {
	const updatedValue = { ...props.modelValue, [inputName]: value }
	emit('update:modelValue', updatedValue)
}

// A map field (§2.3) reports two scalar keys at once (latField + lngField);
// merge them into the snapshot rather than keying by the widget's own name.
const handleFieldsChange = (fields: Record<string, any>) => {
	emit('update:modelValue', { ...props.modelValue, ...fields })
}

const handleContainerChange = (containerData: Record<string, any>) => {
	const updatedValue = { ...props.modelValue, ...containerData }
	emit('update:modelValue', updatedValue)
}

const hasErrors = computed(() => {
	const checkForErrors = (inputs: any[]): boolean => {
		return inputs.some(input => {
			if (isContainer(input)) {
				return checkForErrors(input.inputs)
			}
			return props.errors[input.name]
		})
	}
	return checkForErrors(props.container.inputs)
})

// Get repeatable item containers from local state ONLY
const repeatableItemContainers = computed(() => {
	if (!props.container.repeatable) return []

	// Always use local containers (initialized on mount or added dynamically)
	return localItemContainers.value
})

// Track repeatable input groups for non-nested repeatable containers
const repeatableGroups = ref<number[]>([0])

// Row elements keyed by their render index (nested and flat branches are
// mutually exclusive per container, via hasNestedStructure, so one map
// serves both) — used to scroll a freshly-added row into view.
const rowRefs = ref<Record<number, HTMLElement | null>>({})
const setRowRef = (idx: number, el: unknown) => {
	rowRefs.value[idx] = (el as HTMLElement | null) ?? null
}

// Smooth-scroll the last row into view after it's rendered — the "add" button
// otherwise gives no feedback on a long list, since the new row lands below
// the fold.
const scrollToLastRow = async (lastIdx: number) => {
	await nextTick()
	rowRefs.value[lastIdx]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

// Get the next index for new items
const getNextIndex = computed(() => {
	if (hasNestedStructure.value) {
		const containers = repeatableItemContainers.value
		if (containers.length === 0) return 0

		// Row indices relative to this container: "values[0]" → 0, and
		// "pricing_tiers[2][features][en][1]" → 1 (the feature, not the tier).
		return Math.max(...containers.map(container => itemIndexOf(container.name))) + 1
	}
	return Math.max(...repeatableGroups.value) + 1
})

// Add new group of inputs
const addGroup = () => {
	// For nested structure (with sub-containers)
	if (hasNestedStructure.value) {
		const newIndex = getNextIndex.value
		const containers = repeatableItemContainers.value

		if (containers.length === 0) return

		const templateContainer = containers[0]

		// Create a new container structure by cloning the first one
		const newContainer = createNewItemContainer(templateContainer, newIndex)

		// Add to local state
		localItemContainers.value = [...localItemContainers.value, newContainer]

		// Emit empty values for new inputs
		const updatedValue = { ...props.modelValue }
		initializeContainerValues(newContainer, updatedValue)
		emit('update:modelValue', updatedValue)

		scrollToLastRow(localItemContainers.value.length - 1)
		return
	}

	// For flat structure (direct inputs)
	const newIndex = Math.max(...repeatableGroups.value) + 1
	repeatableGroups.value.push(newIndex)

	scrollToLastRow(repeatableGroups.value.length - 1)
}

// Create a new item container based on template.
// Clone the whole node tree and swap only *this container's* row index — the
// `[n]` immediately following `container.name` — preserving the rest of each
// field's name path. This is critical for multi-level names like
// `values[0][value_translations][en]`, which must become
// `values[1][value_translations][en]` — not `values[1][en]`. It equally keeps a
// nested repeatable's own indices intact: cloning tier row `pricing_tiers[0]`
// maps `pricing_tiers[0][features][en][1][value]` to
// `pricing_tiers[1][features][en][1][value]`, and adding a feature to tier 2
// rewrites only the feature index, never the tier's.
const createNewItemContainer = (template: IDynamicFormContainer, index: number): IDynamicFormContainer => {
	const withIndex = (name: string) => {
		const base = basePath.value
		if (name.startsWith(base)) {
			const rest = name.slice(base.length)
			const row = rest.match(/^\[(\d+)\]/)
			return row ? `${base}[${index}]${rest.slice(row[0].length)}` : `${base}[${index}]${rest}`
		}
		return /\[\d+\]/.test(name) ? name.replace(/\[\d+\]/, `[${index}]`) : `${name}[${index}]`
	}

	const cloneNode = (node: any): any => {
		if (isContainer(node)) {
			return {
				...node,
				name: withIndex(node.name),
				inputs: node.inputs.map(cloneNode)
			}
		}
		return {
			...node,
			name: withIndex(node.name),
			value: undefined
		}
	}

	return cloneNode(template) as IDynamicFormContainer
}

// Initialize values for a new container
const initializeContainerValues = (container: IDynamicFormContainer, values: Record<string, any>) => {
	container.inputs.forEach(input => {
		if (isContainer(input)) {
			initializeContainerValues(input, values)
		} else {
			// Set empty/default values based on input type
			if (input.type === 'boolean') {
				values[input.name] = false
			} else if (input.type === 'number') {
				values[input.name] = 0
			} else {
				values[input.name] = ''
			}
		}
	})
}

// Remove a group of inputs
const removeGroup = (indexToRemove: number) => {
	// For nested structure (with sub-containers)
	if (hasNestedStructure.value) {
		if (localItemContainers.value.length <= 1) return

		const containerToRemove = localItemContainers.value[indexToRemove]
		const updatedValue = { ...props.modelValue }

		// Recursively remove all inputs from this container
		const removeInputValues = (inputs: any[]) => {
			inputs.forEach(input => {
				if (isContainer(input)) {
					removeInputValues(input.inputs)
				} else {
					delete updatedValue[input.name]
				}
			})
		}

		removeInputValues(containerToRemove.inputs)

		// Remove from local state
		localItemContainers.value = localItemContainers.value.filter((_, idx) => idx !== indexToRemove)

		emit('update:modelValue', updatedValue)
		return
	}

	// For flat structure (direct inputs)
	if (repeatableGroups.value.length <= 1) return

	repeatableGroups.value = repeatableGroups.value.filter(idx => idx !== indexToRemove)

	const updatedValue = { ...props.modelValue }
	props.container.inputs.forEach(input => {
		if (!isContainer(input)) {
			const inputName = getInputName(input, indexToRemove)
			delete updatedValue[inputName]
		}
	})

	emit('update:modelValue', updatedValue)
}

// Generate input name with index for repeatable inputs (flat structure)
const getInputName = (input: IDynamicFormInput, groupIndex: number): string => {
	if (!props.container.repeatable) {
		return input.name
	}

	const match = input.name.match(/^([^\[]+)(?:\[0\])?\[(.+)\]$/)

	if (match) {
		const [, baseName, nestedKey] = match
		return `${baseName}[${groupIndex}][${nestedKey}]`
	}

	return `${input.name}[${groupIndex}]`
}

// Get input label with index
const getInputLabel = (input: IDynamicFormInput, groupIndex: number): string => {
	if (!props.container.repeatable || repeatableGroups.value.length === 1) {
		return input.label
	}
	return `${input.label} #${groupIndex + 1}`
}

// Check if this is a repeatable container
const isRepeatable = computed(() => props.container.repeatable ?? false)

// Check if using nested structure (sub-containers for each item)
const hasNestedStructure = computed(() => repeatableItemContainers.value.length > 0)
</script>

<template>
  <div class="dynamic-form-container">
    <!-- Container Header. Also rendered for an unlabelled repeatable container,
         which would otherwise lose its "add row" button — a nested repeatable
         (§2.4) must offer add/remove at every level. -->
    <div
      v-if="container.label || isRepeatable"
      class="container-header"
      :class="{
        'cursor-pointer': container.collapsible,
        'has-error': hasErrors
      }"
      @click="toggleExpanded">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <h3
            v-if="container.label"
            class="text-lg font-semibold text-gray-900 dark:text-gray-100">
            {{ container.label }}
          </h3>
          <span
            v-if="hasErrors"
            class="text-xs text-red-600 dark:text-red-400">
            (Has errors)
          </span>
        </div>

        <div class="flex items-center gap-2">
          <!-- Add Button (only for repeatable containers) -->
          <button
            v-if="isRepeatable && isExpanded"
            type="button"
            class="add-button"
            @click.stop="addGroup">
            <svg
              class="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M12 4v16m8-8H4" />
            </svg>
          </button>

          <!-- Collapse/Expand Icon -->
          <svg
            v-if="container.collapsible"
            class="w-5 h-5 transition-transform duration-200 text-gray-600 dark:text-gray-400"
            :class="{ 'rotate-180': isExpanded }"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>

      <p
        v-if="container.description"
        class="mt-1 text-sm text-gray-600 dark:text-gray-400">
        {{ container.description }}
      </p>
    </div>

    <!-- Container Content -->
    <transition name="expand">
      <div
        v-show="isExpanded"
        class="container-content">
        <!-- Non-repeatable: Single group of inputs/containers -->
        <div
          v-if="!isRepeatable"
          class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <template
            v-for="item in groupTranslations(container.inputs)"
            :key="item.kind === 'input' ? item.input.name : `tr:${item.base}`">
            <TranslatableField
              v-if="item.kind === 'translations'"
              :group="item"
              :form-values="modelValue"
              :errors="errors"
              :locale="locale"
              :hide-label="soleTranslationGroup && !isRepeatable"
              :class="soleTranslationGroup || item.members.some((m) => (m.input.colSpan ?? 1) >= 2) ? 'col-span-full' : ''"
              @update="(name, value) => handleInputChange(name, value)" />
            <template v-else>
              <!-- Nested Container -->
              <DynamicFormContainer
                v-if="isContainer(item.input)"
                :container="item.input"
                :model-value="modelValue"
                :locale="locale"
                :errors="errors"
                class="col-span-full"
                @update:model-value="handleContainerChange" />

              <!-- Regular Input (hidden fields render nothing) -->
              <DynamicFormInputComponent
                v-else-if="item.input.type !== 'hidden'"
                :input="item.input"
                :model-value="modelValue[item.input.name]"
                :form-values="modelValue"
                :locale="locale"
                :error="errors[item.input.name]"
                @update:model-value="(value) => handleInputChange(item.input.name, value)"
                @update:fields="handleFieldsChange" />
            </template>
          </template>
        </div>

        <!-- Repeatable with Nested Structure: Each item is a sub-container -->
        <div
          v-else-if="hasNestedStructure"
          class="space-y-4">
          <div
            v-for="(itemContainer, idx) in repeatableItemContainers"
            :key="itemContainer.name"
            :ref="(el) => setRowRef(idx, el)"
            class="repeatable-group">
            <!-- Group Header with Remove Button -->
            <div
              v-if="repeatableItemContainers.length > 1"
              class="flex items-center justify-between mb-4 pb-2 border-b border-gray-200 dark:border-white/10">
              <span class="text-sm font-medium text-gray-700 dark:text-gray-300">
                {{ container.groupLabel || 'Item' }} #{{ idx + 1 }}
              </span>
              <button
                type="button"
                class="remove-button"
                @click="removeGroup(idx)">
                <svg
                  class="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>

            <!-- Render inputs from this item container -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <template
                v-for="item in groupTranslations(itemContainer.inputs)"
                :key="item.kind === 'input' ? item.input.name : `tr:${item.base}`">
                <TranslatableField
                  v-if="item.kind === 'translations'"
                  :group="item"
                  :form-values="modelValue"
                  :errors="errors"
                  :locale="locale"
                  :hide-label="soleTranslationGroup && !isRepeatable"
                  :class="soleTranslationGroup || item.members.some((m) => (m.input.colSpan ?? 1) >= 2) ? 'col-span-full' : ''"
                  @update="(name, value) => handleInputChange(name, value)" />
                <template v-else>
                  <!-- Nested Container within repeatable item -->
                  <DynamicFormContainer
                    v-if="isContainer(item.input)"
                    :container="item.input"
                    :model-value="modelValue"
                    :locale="locale"
                    :errors="errors"
                    class="col-span-full"
                    @update:model-value="handleContainerChange" />

                  <!-- Regular Input (hidden fields render nothing) -->
                  <DynamicFormInputComponent
                    v-else-if="item.input.type !== 'hidden'"
                    :input="item.input"
                    :model-value="modelValue[item.input.name]"
                    :form-values="modelValue"
                    :locale="locale"
                    :error="errors[item.input.name]"
                    @update:model-value="(value) => handleInputChange(item.input.name, value)"
                    @update:fields="handleFieldsChange" />
                </template>
              </template>
            </div>
          </div>

          <!-- Bottom Add Button — mirrors the header's, so a long list gets a
               visible "add" affordance at the point the user is looking at. -->
          <button
            type="button"
            class="add-button add-button--bottom"
            @click="addGroup">
            <svg
              class="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M12 4v16m8-8H4" />
            </svg>
          </button>
        </div>

        <!-- Repeatable with Flat Structure: Direct inputs repeated -->
        <div
          v-else
          class="space-y-4">
          <div
            v-for="(groupIndex, idx) in repeatableGroups"
            :key="groupIndex"
            :ref="(el) => setRowRef(idx, el)"
            class="repeatable-group">
            <!-- Group Header with Remove Button -->
            <div
              v-if="repeatableGroups.length > 1"
              class="flex items-center justify-between mb-4 pb-2 border-b border-gray-200 dark:border-white/10">
              <span class="text-sm font-medium text-gray-700 dark:text-gray-300">
                {{ container.groupLabel || 'Item' }} #{{ idx + 1 }}
              </span>
              <button
                type="button"
                class="remove-button"
                @click="removeGroup(groupIndex)">
                <svg
                  class="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>

            <!-- Input Grid -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <template
                v-for="input in container.inputs"
                :key="getInputName(input as IDynamicFormInput, groupIndex)">
                <DynamicFormInputComponent
                  v-if="(input as IDynamicFormInput).type !== 'hidden'"
                  :input="{
                    ...(input as IDynamicFormInput),
                    name: getInputName(input as IDynamicFormInput, groupIndex),
                    label: getInputLabel(input as IDynamicFormInput, groupIndex)
                  }"
                  :model-value="modelValue[getInputName(input as IDynamicFormInput, groupIndex)]"
                  :form-values="modelValue"
                  :locale="locale"
                  :error="errors[getInputName(input as IDynamicFormInput, groupIndex)]"
                  @update:model-value="(value) => handleInputChange(getInputName(input as IDynamicFormInput, groupIndex), value)"
                  @update:fields="handleFieldsChange" />
              </template>
            </div>
          </div>

          <!-- Bottom Add Button — mirrors the header's, so a long list gets a
               visible "add" affordance at the point the user is looking at. -->
          <button
            type="button"
            class="add-button add-button--bottom"
            @click="addGroup">
            <svg
              class="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M12 4v16m8-8H4" />
            </svg>
          </button>
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
/* Dark surfaces are translucent WHITE over whatever the form card is, not fixed
   grays: the card is navy in vibrant, zinc in shadcn, #292929 in fluent, and a
   gray-800 section painted navy boxes into the neutral themes. */
.dynamic-form-container {
	@apply border border-gray-200 dark:border-white/10 rounded-lg overflow-hidden;
}

.container-header {
	@apply p-4 bg-gray-50 dark:bg-white/[0.04] border-b border-gray-200 dark:border-white/10;
}

.container-header.cursor-pointer:hover {
	@apply bg-gray-100 dark:bg-white/[0.07];
}

.container-header.has-error {
	@apply border-l-4 border-l-red-500;
}

.container-content {
	@apply p-4 bg-white dark:bg-transparent;
}

.repeatable-group {
	@apply p-4 border border-gray-200 dark:border-white/10 rounded-lg bg-gray-50 dark:bg-white/[0.03];
}

.add-button {
	@apply flex items-center justify-center w-8 h-8 rounded-full bg-primary text-white hover:bg-primary-dark transition-colors;
}

.add-button--bottom {
	@apply mx-auto mt-2;
}

.remove-button {
	@apply flex items-center justify-center w-8 h-8 rounded-full bg-red-500 text-white hover:bg-red-600 transition-colors;
}

/* Expand/Collapse Transition */
.expand-enter-active,
.expand-leave-active {
	transition: all 0.3s ease;
	overflow: hidden;
}

.expand-enter-from,
.expand-leave-to {
	opacity: 0;
	max-height: 0;
}

.expand-enter-to,
.expand-leave-from {
	opacity: 1;
	max-height: 2000px;
}
</style>