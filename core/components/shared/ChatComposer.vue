<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue";
import { LoaderCircle, Paperclip, Send, X } from "lucide-vue-next";
import { useDynamicUi } from "../../context";

// The message box (§18.5): text, an optional attachment, send. Emits
// `send({body, attachment})`; the page calls `reset()` once the message is accepted,
// so a failed send keeps what was typed.
const props = withDefaults(defineProps<{ sending?: boolean; allowAttachments?: boolean; accept?: string; disabled?: boolean }>(), {
	sending: false,
	allowAttachments: true,
	accept: "image/*,application/pdf",
	disabled: false,
});
const emit = defineEmits<{ send: [payload: { body: string; attachment: File | null }] }>();
const { tr: t } = useDynamicUi();

const body = ref("");
const file = ref<File | null>(null);
const preview = ref<string | null>(null);
const picker = ref<HTMLInputElement | null>(null);

function clearFile() {
	if (preview.value) URL.revokeObjectURL(preview.value);
	file.value = null;
	preview.value = null;
	if (picker.value) picker.value.value = "";
}
function pick(e: Event) {
	const f = (e.target as HTMLInputElement).files?.[0] ?? null;
	clearFile();
	if (!f) return;
	file.value = f;
	if (f.type.startsWith("image/")) preview.value = URL.createObjectURL(f);
}
function submit() {
	if (props.sending || props.disabled || (!body.value.trim() && !file.value)) return;
	emit("send", { body: body.value.trim(), attachment: file.value });
}
function reset() {
	body.value = "";
	clearFile();
}
defineExpose({ reset });
onBeforeUnmount(clearFile);
</script>

<template>
  <form
    class="border-t border-gray-100 p-2 dark:border-white/10"
    @submit.prevent="submit">
    <div
      v-if="file"
      class="mb-2 flex items-center gap-2 rounded-xl bg-gray-50 p-2 text-sm dark:bg-white/5">
      <img
        v-if="preview"
        :src="preview"
        alt=""
        class="h-12 w-12 rounded-lg object-cover">
      <Paperclip
        v-else
        class="size-4" />
      <span class="min-w-0 flex-1 truncate">{{ file.name }}</span>
      <button
        type="button"
        :aria-label="t('ui.remove')"
        @click="clearFile"><X class="size-4" /></button>
    </div>
    <div class="flex items-end gap-2">
      <template v-if="allowAttachments">
        <input
          ref="picker"
          type="file"
          class="hidden"
          :accept="accept"
          @change="pick">
        <button
          type="button"
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10"
          :disabled="disabled"
          :aria-label="t('chat.attach')"
          @click="picker?.click()"><Paperclip class="size-5" /></button>
      </template>
      <textarea
        v-model="body"
        rows="1"
        :disabled="disabled"
        class="max-h-32 min-h-10 flex-1 resize-none rounded-2xl border-gray-200 text-sm dark:border-white/10 dark:bg-gray-800 dark:text-white"
        :placeholder="t('chat.placeholder')"
        @keydown.enter.exact.prevent="submit" />
      <button
        type="submit"
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-white disabled:opacity-50"
        :disabled="sending || disabled"
        :aria-label="t('chat.send')">
        <LoaderCircle
          v-if="sending"
          class="size-5 animate-spin" />
        <Send
          v-else
          class="size-5 rtl:-scale-x-100" />
      </button>
    </div>
  </form>
</template>
