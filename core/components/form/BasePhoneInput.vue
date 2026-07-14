<script setup lang="ts">
import { ref } from "vue";
import { VueTelInput } from "vue-tel-input";

// International phone input (form type "phone") — country picker + per-country
// formatting and validation, on top of vue-tel-input.
//
// It submits the E.164 number ("+963931234567"), NOT what the user typed. The typed
// string is display-formatted ("093 123 4567") and country-relative, so storing it
// means the same phone can land in the database in half a dozen shapes and can never
// be matched, deduped or dialled reliably. E.164 is the one canonical form.
//
// The vendor stylesheet is imported and re-themed in assets/css/_telInput.css, next
// to the vue-multiselect theming — not here — so the control follows the brand and
// dark mode like every other input.
const props = withDefaults(
	defineProps<{
		modelValue?: string | null;
		/** ISO-2, e.g. "SY". The country the picker starts on. */
		defaultCountry?: string;
		label?: string;
		placeholder?: string;
		required?: boolean;
		disabled?: boolean;
		error?: string;
		helper?: string;
	}>(),
	{ defaultCountry: "SY" },
);

const emit = defineEmits<{
	"update:modelValue": [value: string | null];
	/** Whether the current number is valid for the selected country. */
	"update:valid": [valid: boolean];
}>();

const isValid = ref<boolean | null>(null);

/**
 * vue-tel-input hands back the raw input plus a parsed object. Prefer the parsed
 * `number` (E.164); fall back to the raw text while the number is still incomplete,
 * so the field isn't blanked mid-typing.
 */
const onInput = (raw: string, phone: any) => {
	isValid.value = phone?.valid ?? null;
	emit("update:valid", !!phone?.valid);
	emit("update:modelValue", phone?.valid ? phone.number : (raw || null));
};
</script>

<template>
  <div>
    <label
      v-if="label"
      class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-200">
      {{ label }}
      <span
        v-if="required"
        class="text-red-500">*</span>
    </label>

    <VueTelInput
      :model-value="modelValue ?? ''"
      class="dui-tel"
      :class="[error || isValid === false ? 'dui-tel--error' : '', disabled ? 'dui-tel--disabled' : '']"
      mode="international"
      :default-country="defaultCountry"
      :disabled="disabled"
      :auto-format="true"
      :valid-characters-only="true"
      :input-options="{ placeholder: placeholder ?? '', showDialCode: false, required }"
      :dropdown-options="{ showDialCodeInSelection: true, showFlags: true, showSearchBox: true }"
      @on-input="onInput" />

    <p
      v-if="helper && !error"
      class="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
      {{ helper }}
    </p>
    <p
      v-if="error"
      class="mt-1.5 text-xs text-red-500">
      {{ error }}
    </p>
  </div>
</template>
