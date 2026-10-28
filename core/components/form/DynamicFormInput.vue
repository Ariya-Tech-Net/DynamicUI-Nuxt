<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useDynamicUi } from '../../context'
import type { IDynamicFormInput, SelectInputOption } from '../../types/IDynamicForm'
import BaseInput from './BaseInput.vue'
import BaseSelect from './BaseSelect.vue'
import BaseChoiceCards from './BaseChoiceCards.vue'
import BaseImageInput from './BaseImageInput.vue'
import BaseFileInput from './BaseFileInput.vue'
import BaseToggle from './BaseToggle.vue'
import BaseColorSelector from './BaseColorSelector.vue'
import BaseTextEditor from './BaseTextEditor.vue'
import BaseMapInput from './BaseMapInput.vue'
import BaseOrderableList from './BaseOrderableList.vue'
import BaseRating from './BaseRating.vue'
import BaseTagsInput from './BaseTagsInput.vue'
import BaseRange from './BaseRange.vue'
import BaseSignaturePad from './BaseSignaturePad.vue'
import BasePhoneInput from './BasePhoneInput.vue'
import BaseEmojiInput from './BaseEmojiInput.vue'
import BaseListInput from './BaseListInput.vue'

interface Props {
	input: IDynamicFormInput
	modelValue?: any
	locale?: string
	error?: string
	// All form values (keyed by field name) — needed so cascading selects can
	// read the value of the input(s) they depend on (NUXT_INTEGRATION.md §2.2).
	formValues?: Record<string, any>
}

const props = withDefaults(defineProps<Props>(), {
	locale: 'en',
	error: '',
	formValues: () => ({})
})

const emit = defineEmits<{
	'update:modelValue': [value: any]
	// A `map` field writes TWO scalar form keys (latField/lngField) rather than its
	// own `name`, so it reports via this channel instead of update:modelValue.
	'update:fields': [fields: Record<string, any>]
}>()


const { customComponent } = useDynamicUi()
const localValue = ref(props.modelValue)

watch(() => props.modelValue, (newValue) => {
	localValue.value = newValue
})

const handleInput = (value: any) => {
	localValue.value = value
	emit('update:modelValue', value)
}

/**
 * The component the HOST registered for this custom field, if any.
 *
 * Used only as the #custom slot's FALLBACK, so an app that already forwards the
 * slot behaves exactly as before. Registering is what lets a portal delete the
 * page file whose only job was that forwarding.
 */
// A select drawn as cards (§2.2) — only a SINGLE choice from STATIC options: a
// searched or cascading select has nothing to lay out until the user acts, and a
// multiple one is a different control. Anything else ignores `display`.
const asCards = computed(() =>
	props.input.type === 'select'
	&& (props.input.display === 'cards' || props.input.display === 'ui-theme')
	&& !props.input.multiple
	&& !props.input.allowedValues?.search_url
	&& !props.input.allowedValues?.depends_on?.length,
)

const registeredCustom = computed(() =>
	props.input?.type === 'custom' ? customComponent(props.input?.component) : null,
)

// Map field (type: "map", §2.3): derive the marker from the two scalar keys this
// widget owns, falling back to its defaultCenter; on pick, write both keys back.
const latKey = computed(() => props.input.latField ?? 'lat')
const lngKey = computed(() => props.input.lngField ?? 'lng')
const mapPoint = computed<{ lat: number; lng: number } | null>(() => {
	const lat = Number(props.formValues?.[latKey.value])
	const lng = Number(props.formValues?.[lngKey.value])
	if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng }
	return props.input.defaultCenter ?? null
})
const handleMapInput = (pt: { lat: number; lng: number }) => {
	emit('update:fields', { [latKey.value]: pt.lat, [lngKey.value]: pt.lng })
}

const selectOptions = computed((): SelectInputOption[] => {
	if (!props.input.allowedValues?.options) {
		return []
	}
	return props.input.allowedValues.options
})

// Grid column span classes. `min-w-0` overrides the grid item's default
// `min-width: auto` — without it a long unbroken string (a filename with no
// spaces) forces the grid track to grow past the viewport instead of letting
// a child's `truncate` clip it, which is exactly what happened to file names
// in BaseFileInput/BaseImageInput on narrow screens.
const colSpanClasses = computed(() => {
	const span = props.input.colSpan || 1
	return `col-span-${span} min-w-0`
})
</script>

<template>
  <div :class="colSpanClasses">
    <!-- `image` gets the thumbnail/lightbox picker; `file` gets the generic one.
         They used to share BaseImageInput, which hard-filters non-images — so a
         `file` field looked like an image field AND silently swallowed any PDF or
         spreadsheet the user picked. -->
    <BaseImageInput
      v-if="input.type === 'image'"
      :model-value="localValue"
      :label="input.label"
      :required="input.required"
      :error="error"
      :helper="input.helper"
      :disabled="input.disabled"
      :readonly="input.readonly"
      @file-selected="handleInput" />
    <BaseFileInput
      v-else-if="input.type === 'file'"
      :model-value="localValue"
      :label="input.label"
      :required="input.required"
      :error="error"
      :helper="input.helper"
      :disabled="input.disabled"
      :readonly="input.readonly"
      @file-selected="handleInput" />
    <BaseToggle
      v-else-if="input.type === 'boolean'"
      v-model="localValue"
      :label="input.label"
      :required="input.required"
      :disabled="input.disabled"
      :readonly="input.readonly"
      :error="error"
      :helper="input.helper"
      @update:model-value="handleInput" />
    <!-- Cards (§2.2): only a single choice from options already in hand — a searched
         or cascading select has nothing to lay out until the user types. -->
    <BaseChoiceCards
      v-else-if="asCards"
      :model-value="localValue"
      :display="input.display === 'ui-theme' ? 'ui-theme' : 'cards'"
      :options="selectOptions"
      :label="input.label"
      :required="input.required"
      :disabled="input.disabled"
      :readonly="input.readonly"
      :error="error"
      :helper="input.helper"
      :locale="locale"
      @update:model-value="handleInput" />
    <BaseSelect
      v-else-if="input.type === 'select' || input.type === 'multi-select'"
      :model-value="localValue"
      :multiple="input.multiple"
      :required="input.required"
      :disabled="input.disabled"
      :readonly="input.readonly"
      :label="input.label"
      :error="error"
      :options="selectOptions"
      :api-url="input.allowedValues?.search_url"
      :depends-on="input.allowedValues?.depends_on"
      :form-values="formValues"
      :locale="locale"
      @update:model-value="handleInput" />
    <BaseColorSelector
      v-else-if="input.type === 'color'"
      :model-value="localValue"
      :required="input.required"
      :disabled="input.disabled"
      :label="input.label"
      :error="error"
      :helper="input.helper"
      :allow-clear="input.allowClear ?? true"
      @update:model-value="handleInput" />
    <BaseTextEditor
      v-else-if="input.type === 'textEditor'"
      :model-value="localValue"
      :label="input.label"
      :placeholder="input.placeholder"
      :required="input.required"
      :disabled="input.disabled"
      :readonly="input.readonly"
      :error="error"
      :helper="input.helper"
      @update:model-value="handleInput" />
    <BaseRating
      v-else-if="input.type === 'rating'"
      :model-value="localValue"
      :max="input.max"
      :allow-half="input.allowHalf"
      :label="input.label"
      :required="input.required"
      :disabled="input.disabled"
      :error="error"
      :helper="input.helper"
      @update:model-value="handleInput" />
    <BaseTagsInput
      v-else-if="input.type === 'tags'"
      :model-value="localValue"
      :suggestions="input.suggestions"
      :max-tags="input.maxTags"
      :max-length="input.maxLength"
      :label="input.label"
      :placeholder="input.placeholder"
      :required="input.required"
      :disabled="input.disabled"
      :error="error"
      :helper="input.helper"
      @update:model-value="handleInput" />
    <BaseRange
      v-else-if="input.type === 'range'"
      :model-value="localValue"
      :min="input.min"
      :max="input.max"
      :step="typeof input.step === 'string' ? Number(input.step) : input.step"
      :unit="input.unit"
      :label="input.label"
      :required="input.required"
      :disabled="input.disabled"
      :error="error"
      :helper="input.helper"
      @update:model-value="handleInput" />
    <BaseListInput
      v-else-if="input.type === 'list'"
      :model-value="localValue"
      :item-type="input.itemType === 'textAria' ? 'textarea' : input.itemType"
      :max-items="input.maxItems"
      :min-items="input.minItems"
      :max-length="input.maxLength"
      :add-label="input.addLabel"
      :label="input.label"
      :placeholder="input.placeholder"
      :required="input.required"
      :disabled="input.disabled"
      :error="error"
      :helper="input.helper"
      @update:model-value="handleInput" />
    <BaseEmojiInput
      v-else-if="input.type === 'emoji'"
      :model-value="localValue"
      :multiple="input.multiple"
      :label="input.label"
      :required="input.required"
      :disabled="input.disabled"
      :error="error"
      :helper="input.helper"
      @update:model-value="handleInput" />
    <BasePhoneInput
      v-else-if="input.type === 'phone'"
      :model-value="localValue"
      :default-country="input.defaultCountry"
      :only-countries="input.onlyCountries"
      :preferred-countries="input.preferredCountries"
      :ignored-countries="input.ignoredCountries"
      :label="input.label"
      :placeholder="input.placeholder"
      :required="input.required"
      :disabled="input.disabled"
      :error="error"
      :helper="input.helper"
      @update:model-value="handleInput" />
    <BaseSignaturePad
      v-else-if="input.type === 'signature'"
      :model-value="localValue"
      :pen-color="input.penColor"
      :height="input.height"
      :label="input.label"
      :required="input.required"
      :disabled="input.disabled"
      :error="error"
      :helper="input.helper"
      @update:model-value="handleInput" />
    <BaseOrderableList
      v-else-if="input.type === 'orderable_list'"
      :model-value="localValue"
      :items="input.items"
      :label="input.label"
      :required="input.required"
      :disabled="input.disabled"
      :error="error"
      :helper="input.helper"
      @update:model-value="handleInput" />
    <BaseMapInput
      v-else-if="input.type === 'map'"
      :model-value="mapPoint"
      :label="input.label"
      :required="input.required"
      :disabled="input.disabled"
      :zoom="input.zoom"
      :default-center="input.defaultCenter"
      :error="error"
      :helper="input.helper"
      @update:model-value="handleMapInput" />
    <!-- Custom component (type "custom", §2.13). The library renders nothing itself —
         it exposes a scoped slot, forwarded up to the host, carrying the server's input
         (label, `component` tag name, any `componentProps`), the current value, and an
         `update` callback. The host drops in whatever component it likes; the value it
         reports through `update` is submitted with the form under the field's `name`,
         and the field keeps its position in the server-declared order because it renders
         right here, inline in the loop. -->
    <div v-else-if="input.type === 'custom'">
      <!-- The host's slot WINS. Registering a component is additive: an app that
           already passes #custom keeps working untouched. -->
      <slot
        name="custom"
        :input="input"
        :model-value="localValue"
        :update="handleInput">
        <!-- Slot fallback: the registered component, if the host registered one
             under this name (createDynamicUI({ customComponents })). This is
             what lets a portal drop its host page — the one whose only job was
             to forward this slot. -->
        <component
          :is="registeredCustom"
          v-if="registeredCustom"
          :input="input"
          :model-value="localValue"
          :update="handleInput" />
      </slot>
    </div>
    <BaseInput
      v-else
      :model-value="localValue"
      :type="input.type"
      :placeholder="input.placeholder"
      :required="input.required"
      :disabled="input.disabled"
      :readonly="input.readonly"
      :step="input.step"
      :rows="input.rows"
      :label="input.label"
      :error="error"
      :helper="input.helper"
      :prefix="input.prefix"
      :suffix="input.suffix"
      :voice="input.voice"
      @update:model-value="handleInput" />
  </div>
</template>