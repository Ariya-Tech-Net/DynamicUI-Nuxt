<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { LoaderCircle, Paperclip } from "lucide-vue-next";
import { useDynamicUi } from "../../context";
import { chatDay, chatTime } from "./chatTime";

// A thread's messages grouped by day (§18.5). Mine — `is_mine`, else
// `sender_type === myType` — sit at the end side. New messages scroll into view;
// an older page prepended keeps the reader's place; scrolling to the top emits
// `loadOlder`. Message: `{id, body, attachment_url, sender_type, sender_name,
// created_at}`.
const props = withDefaults(defineProps<{ messages: any[]; myType: string; hasMore?: boolean; loadingOlder?: boolean }>(), { hasMore: false, loadingOlder: false });
const emit = defineEmits<{ loadOlder: [] }>();
const { tr: t, config } = useDynamicUi();

const mine = (m: any) => m.is_mine ?? m.sender_type === props.myType;
const isImage = (u: string) => /\.(png|jpe?g|webp|gif)(\?|$)/i.test(u);
const days = computed(() => {
	const out: { key: string; label: string; items: any[] }[] = [];
	for (const m of props.messages) {
		const key = new Date(m.created_at).toDateString();
		if (out.at(-1)?.key !== key) out.push({ key, label: chatDay(m.created_at, config.locale, t), items: [] });
		out.at(-1)!.items.push(m);
	}
	return out;
});

const scroller = ref<HTMLElement | null>(null);
let heightBefore = 0;
watch(
	() => props.messages[0]?.id,
	async (id, old) => {
		if (!scroller.value || !old || id === old) return;
		await nextTick();
		scroller.value.scrollTop += scroller.value.scrollHeight - heightBefore;
	},
);
watch(
	() => props.messages.at(-1)?.id,
	async () => {
		await nextTick();
		if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight;
	},
	{ immediate: true },
);
function onScroll() {
	const el = scroller.value;
	if (!el || el.scrollTop > 40 || !props.hasMore || props.loadingOlder) return;
	heightBefore = el.scrollHeight;
	emit("loadOlder");
}
</script>

<template>
  <div
    ref="scroller"
    class="h-full overflow-y-auto px-3 py-4"
    @scroll.passive="onScroll">
    <div
      v-if="loadingOlder"
      class="flex justify-center py-2">
      <LoaderCircle class="size-5 animate-spin text-gray-400" />
    </div>
    <template
      v-for="d in days"
      :key="d.key">
      <p class="my-3 text-center text-xs font-semibold text-gray-400">{{ d.label }}</p>
      <div
        v-for="m in d.items"
        :key="m.id"
        class="my-1 flex"
        :class="mine(m) ? 'justify-end' : 'justify-start'">
        <div
          class="max-w-[78%] rounded-2xl px-3.5 py-2.5 text-sm"
          :class="mine(m) ? 'rounded-ee-md bg-primary text-white' : 'rounded-es-md bg-gray-100 text-gray-900 dark:bg-white/10 dark:text-white'">
          <p
            v-if="!mine(m) && m.sender_name"
            class="mb-0.5 text-[11px] font-bold text-primary">{{ m.sender_name }}</p>
          <a
            v-if="m.attachment_url"
            :href="m.attachment_url"
            target="_blank"
            rel="noopener"
            class="mb-1.5 block">
            <img
              v-if="isImage(m.attachment_url)"
              :src="m.attachment_url"
              alt=""
              class="max-h-48 rounded-xl object-cover">
            <span
              v-else
              class="inline-flex items-center gap-1 underline"><Paperclip class="size-3.5" />{{ String(m.attachment_url).split("/").pop() }}</span>
          </a>
          <p
            v-if="m.body"
            class="whitespace-pre-line leading-relaxed">{{ m.body }}</p>
          <p
            class="mt-0.5 text-[10px]"
            :class="mine(m) ? 'text-white/70' : 'text-gray-400'">{{ chatTime(m.created_at, config.locale) }}</p>
        </div>
      </div>
    </template>
  </div>
</template>
