<!--
  BaseTextEditor — dependency-free rich-text editor for the `textEditor` field
  type (NUXT_INTEGRATION.md §2.1). It edits a contenteditable surface and emits
  an **HTML string** as its value (render it back read-only with the `html`
  show-field type, §6.3).

  No external editor library: formatting is driven by document.execCommand, the
  standard zero-dependency way to drive a contenteditable surface (deprecated but
  supported in every evergreen browser). Toolbar: bold / italic / underline / H2
  / bullet & numbered lists / link / clear-formatting.
-->
<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import LucideIcon from "../base/LucideIcon.vue";

interface Props {
	modelValue?: string;
	label?: string;
	required?: boolean;
	disabled?: boolean;
	readonly?: boolean;
	placeholder?: string;
	error?: string;
	helper?: string;
}

const props = withDefaults(defineProps<Props>(), {
	modelValue: "",
	required: false,
	disabled: false,
	readonly: false,
});

const emit = defineEmits<{
	"update:modelValue": [value: string];
}>();

const editorRef = ref<HTMLDivElement | null>(null);
const errorMessageRef = ref(props.error ?? "");
const isEmpty = ref(!props.modelValue);

watch(
	() => props.error,
	(val) => {
		errorMessageRef.value = val ?? "";
	},
);

// Push external value changes into the DOM, but only when it actually differs —
// writing innerHTML while the user is typing would reset the caret.
watch(
	() => props.modelValue,
	(val) => {
		if (editorRef.value && (val ?? "") !== editorRef.value.innerHTML) {
			editorRef.value.innerHTML = val ?? "";
			isEmpty.value = !val;
		}
	},
);

onMounted(() => {
	if (editorRef.value) editorRef.value.innerHTML = props.modelValue ?? "";
	isEmpty.value = !props.modelValue;
});

// Browsers emit a placeholder <br>/<p><br></p> for an "empty" contenteditable —
// normalise those to "" so required-validation and the placeholder behave.
const normalize = (html: string): string =>
	html === "<br>" || html === "<p><br></p>" || html === "<div><br></div>"
		? ""
		: html;

const onInput = () => {
	if (!editorRef.value) return;
	errorMessageRef.value = "";
	const html = normalize(editorRef.value.innerHTML);
	isEmpty.value = html === "";
	emit("update:modelValue", html);
};

const exec = (command: string, value?: string) => {
	if (props.disabled || props.readonly) return;
	editorRef.value?.focus();
	document.execCommand(command, false, value);
	onInput();
};

const toolbar: Array<{ cmd: string; arg?: string; icon: string; title: string }> = [
	{ cmd: "bold", icon: "Bold", title: "Bold" },
	{ cmd: "italic", icon: "Italic", title: "Italic" },
	{ cmd: "underline", icon: "Underline", title: "Underline" },
	{ cmd: "formatBlock", arg: "<h2>", icon: "Heading2", title: "Heading" },
	{ cmd: "insertUnorderedList", icon: "List", title: "Bullet list" },
	{ cmd: "insertOrderedList", icon: "ListOrdered", title: "Numbered list" },
	{ cmd: "removeFormat", icon: "RemoveFormatting", title: "Clear formatting" },
];

const addLink = () => {
	if (props.disabled || props.readonly) return;
	const url = window.prompt("Link URL");
	if (url) exec("createLink", url);
};
</script>

<template>
  <div class="space-y-1">
    <label
      v-if="label"
      class="block text-sm font-medium text-gray-700 dark:text-gray-200">
      {{ label }}
      <span
        v-if="required"
        class="text-red-500">*</span>
    </label>

    <div
      class="ui-input overflow-hidden !p-0"
      :class="[
        errorMessageRef ? 'ui-input--error' : '',
        disabled ? 'ui-input--disabled' : '',
      ]">
      <!-- Toolbar (mousedown.prevent keeps the editor selection while clicking) -->
      <div
        v-if="!readonly"
        class="flex flex-wrap items-center gap-0.5 border-b border-gray-200 px-1.5 py-1 dark:border-white/10"
        @mousedown.prevent>
        <button
          v-for="(btn, i) in toolbar"
          :key="i"
          type="button"
          :title="btn.title"
          :disabled="disabled"
          class="inline-flex h-7 w-7 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 hover:text-primary disabled:opacity-40 dark:text-gray-300 dark:hover:bg-white/10"
          @click="exec(btn.cmd, btn.arg)">
          <LucideIcon
            :name="btn.icon"
            class="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Link"
          :disabled="disabled"
          class="inline-flex h-7 w-7 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 hover:text-primary disabled:opacity-40 dark:text-gray-300 dark:hover:bg-white/10"
          @click="addLink">
          <LucideIcon
            name="Link"
            class="h-4 w-4" />
        </button>
      </div>

      <!-- Editable surface -->
      <div class="relative">
        <div
          ref="editorRef"
          :contenteditable="!disabled && !readonly"
          role="textbox"
          aria-multiline="true"
          class="dynamic-ui-prose min-h-[8rem] px-3 py-2 text-sm leading-relaxed focus:outline-none"
          @input="onInput" />
        <span
          v-if="isEmpty && placeholder"
          class="pointer-events-none absolute start-3 top-2 select-none text-sm text-gray-400">
          {{ placeholder }}
        </span>
      </div>
    </div>

    <p
      v-if="errorMessageRef"
      class="mt-1 text-sm text-red-600 dark:text-red-400">
      {{ errorMessageRef }}
    </p>
    <p
      v-else-if="helper"
      class="mt-1 text-sm text-gray-500 dark:text-gray-400">
      {{ helper }}
    </p>
  </div>
</template>

<style scoped>
/* Tailwind's preflight resets list/heading styling, so restore just enough for
   the editor surface to reflect the HTML it produces. */
.dynamic-ui-prose :deep(h2) {
	font-size: 1.25rem;
	font-weight: 700;
	margin: 0.5em 0;
}
.dynamic-ui-prose :deep(ul) {
	list-style: disc;
	padding-inline-start: 1.5rem;
	margin: 0.25rem 0;
}
.dynamic-ui-prose :deep(ol) {
	list-style: decimal;
	padding-inline-start: 1.5rem;
	margin: 0.25rem 0;
}
.dynamic-ui-prose :deep(a) {
	color: #7851a9;
	text-decoration: underline;
}
</style>
