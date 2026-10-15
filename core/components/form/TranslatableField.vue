<script setup lang="ts">
import { computed, ref, watch } from "vue";
import DynamicFormInputComponent from "./DynamicFormInput.vue";
import type { TranslationGroup } from "../../utils/translationGroups";
import { useDynamicUi } from "../../context";

// One translated field shown as ONE input with language tabs (utils/translationGroups).
//
// Every language's input still exists in the form state and submits under its own
// name — only one is on screen at a time. So the tabs have to surface what is
// happening behind them: a dot on a tab whose language is FILLED (so "Translate"
// visibly did something), a red dot on a tab with an ERROR, and the group jumps to
// the first errored tab when a submit comes back with errors — otherwise "name (Kurdish)
// is required" would point at a box the user cannot see.
const props = defineProps<{
	group: TranslationGroup;
	formValues: Record<string, any>;
	errors?: Record<string, any>;
	locale?: string;
	/** Tabs only — the surrounding container's header already names the field. */
	hideLabel?: boolean;
}>();

const emit = defineEmits<{
	update: [name: string, value: any];
}>();

// Open on the UI's own language when it is one of the tabs — the language the user is
// most likely writing in — else the first. `config.locale` (the app's active language)
// before the form's `locale` prop, which defaults to "en" and opened an Arabic panel's
// forms on the English tab.
const { config } = useDynamicUi();
const uiLang = (config?.locale ?? props.locale ?? "").toLowerCase().split(/[-_]/)[0];
const initial = props.group.members.find((m) => m.lang.toLowerCase().split(/[-_]/)[0] === uiLang)?.lang
	?? props.group.members[0]?.lang;
const active = ref<string>(initial);

const activeMember = computed(() => props.group.members.find((m) => m.lang === active.value) ?? props.group.members[0]);

const isFilled = (name: string) => {
	const v = props.formValues?.[name];
	return v !== null && v !== undefined && String(v).trim() !== "";
};
const hasError = (name: string) => !!props.errors?.[name];

// Jump to the first errored language when errors arrive.
watch(
	() => props.group.members.map((m) => (hasError(m.input.name) ? 1 : 0)).join(""),
	() => {
		if (activeMember.value && hasError(activeMember.value.input.name)) return;
		const firstErr = props.group.members.find((m) => hasError(m.input.name));
		if (firstErr) active.value = firstErr.lang;
	},
);

const required = computed(() => props.group.members.some((m) => m.input.required));

/** The active input under the GROUP's label — the language is on the tab already. */
const shownInput = computed(() => ({ ...activeMember.value.input, label: undefined }));
</script>

<template>
  <div class="dui-translatable">
    <div
      class="mb-1.5 flex flex-wrap items-center gap-2"
      :class="hideLabel ? 'justify-end' : 'justify-between'">
      <span
        v-if="!hideLabel"
        class="ui-label">
        {{ group.label }}
        <span
          v-if="required"
          class="text-red-500">*</span>
      </span>
      <div
        role="tablist"
        class="dui-lang-tabs">
        <button
          v-for="m in group.members"
          :key="m.lang"
          type="button"
          role="tab"
          :aria-selected="m.lang === active"
          class="dui-lang-tab"
          :class="m.lang === active ? 'dui-lang-tab--active' : ''"
          @click="active = m.lang">
          <span>{{ m.tab }}</span>
          <span
            v-if="hasError(m.input.name)"
            class="h-1.5 w-1.5 rounded-full bg-red-500" />
          <span
            v-else-if="isFilled(m.input.name)"
            class="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        </button>
      </div>
    </div>
    <!-- Keyed by name, so switching tabs swaps the input (its own value, error and
         text direction) instead of reusing one box across languages. -->
    <DynamicFormInputComponent
      :key="activeMember.input.name"
      :input="shownInput"
      :model-value="formValues[activeMember.input.name]"
      :form-values="formValues"
      :locale="locale"
      :error="errors?.[activeMember.input.name]"
      :dir="activeMember.lang === 'ar' || activeMember.lang === 'ku' || activeMember.lang === 'fa' || activeMember.lang === 'he' ? 'rtl' : 'ltr'"
      @update:model-value="(value) => emit('update', activeMember.input.name, value)" />
  </div>
</template>

<style scoped>
.dui-lang-tabs {
  @apply inline-flex items-center gap-0.5 rounded-lg bg-gray-100 p-0.5 dark:bg-white/10;
}
.dui-lang-tab {
  @apply inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-gray-600 transition-colors
    hover:text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40
    dark:text-gray-300 dark:hover:text-white;
}
.dui-lang-tab--active {
  @apply bg-white text-gray-900 shadow-sm dark:bg-white/15 dark:text-white;
}
</style>
