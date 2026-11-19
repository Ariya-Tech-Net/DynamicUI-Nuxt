<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { Loader2 } from "lucide-vue-next";
import { useDynamicUi } from "../../context";
import StarRating from "../base/StarRating.vue";
import NetImage from "./NetImage.vue";

// Reviews of anything — a product, a store, a teacher (§18.3). Reads `listUrl`
// (`{[listKey]: {data, last_page}}` or a bare array; `listKey` may be a dotted path), offers "write a review" when
// `canReview` (or `{can_review: true}` from `eligibilityUrl`), and POSTs
// `{rating, [bodyKey]}` to `submitUrl`. The same props as the Flutter twin.
const props = withDefaults(
	defineProps<{
		listUrl: string;
		listKey?: string;
		submitUrl?: string | null;
		canReview?: boolean | null;
		eligibilityUrl?: string | null;
		eligibilityQuery?: Record<string, unknown> | null;
		bodyKey?: string;
		title?: string | null;
	}>(),
	{ listKey: "reviews", submitUrl: null, canReview: null, eligibilityUrl: null, eligibilityQuery: null, bodyKey: "comment", title: null },
);
const emit = defineEmits<{ changed: [] }>();
const { tr: t, http, notify, formatDate } = useDynamicUi();

const reviews = ref<any[]>([]);
const page = ref(1);
const lastPage = ref(1);
const can = ref(false);
const loaded = ref(false);
const loadingMore = ref(false);

const rowsOf = (res: any) => {
	// `listKey` may be a path (`teacher.reviews`) when the reviews ride inside a record.
	const col = props.listKey.split(".").reduce((o: any, k) => o?.[k], res) ?? res?.data ?? res;
	return { rows: Array.isArray(col) ? col : (col?.data ?? []), last: Number(col?.last_page ?? 1) };
};
const author = (r: any) => r.student ?? r.customer ?? r.author ?? null;

async function load() {
	try {
		const { rows, last } = rowsOf(await http(props.listUrl));
		reviews.value = rows;
		lastPage.value = last;
		page.value = 1;
	} catch {
		reviews.value = [];
	}
	can.value = props.canReview ?? false;
	if (props.canReview == null && props.eligibilityUrl) {
		try {
			const e: any = await http(props.eligibilityUrl, { query: props.eligibilityQuery ?? undefined });
			can.value = e?.can_review === true;
		} catch {}
	}
	loaded.value = true;
}

async function more() {
	loadingMore.value = true;
	try {
		const { rows } = rowsOf(await http(props.listUrl, { query: { page: page.value + 1 } }));
		reviews.value.push(...rows);
		page.value += 1;
	} finally {
		loadingMore.value = false;
	}
}

const writing = ref(false);
const rating = ref(0);
const hover = ref<number | null>(null);
const text = ref("");
const saving = ref(false);
async function submit() {
	if (!rating.value) return notify.error(t("reviews.rating_required"));
	if (!props.submitUrl || saving.value) return;
	saving.value = true;
	try {
		const res: any = await http(props.submitUrl, { method: "POST", body: { rating: rating.value, [props.bodyKey]: text.value.trim() } });
		notify.success(res?.message ?? t("reviews.thanks"));
		writing.value = false;
		rating.value = 0;
		text.value = "";
		emit("changed");
		await load();
	} catch (e: any) {
		notify.error(e?.data?.message ?? t("ui.error"));
	} finally {
		saving.value = false;
	}
}

onMounted(load);
watch(() => props.listUrl, load);
</script>

<template>
  <section v-if="loaded">
    <div class="mb-3 flex items-center justify-between gap-3">
      <h3 class="text-lg font-bold text-gray-900 dark:text-white">{{ title ?? t("reviews.title") }}</h3>
      <button
        v-if="can && submitUrl && !writing"
        type="button"
        class="text-sm font-semibold text-primary hover:underline"
        @click="writing = true">{{ t("reviews.write") }}</button>
    </div>

    <form
      v-if="writing"
      class="mb-4 space-y-3 rounded-2xl border border-gray-100 p-4 dark:border-white/10"
      @submit.prevent="submit">
      <StarRating
        :value="rating"
        :preview="hover"
        interactive
        size="h-8 w-8"
        @select="rating = $event"
        @hover="hover = $event" />
      <textarea
        v-model="text"
        rows="3"
        class="w-full rounded-xl border-gray-200 text-sm dark:border-white/10 dark:bg-gray-800"
        :placeholder="t('reviews.comment_placeholder')" />
      <div class="flex justify-end gap-2">
        <button
          type="button"
          class="rounded-xl px-4 py-2 text-sm font-semibold text-gray-500"
          @click="writing = false">{{ t("ui.cancel") }}</button>
        <button
          type="submit"
          :disabled="saving"
          class="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          <Loader2
            v-if="saving"
            class="size-4 animate-spin" />
          {{ t("reviews.submit") }}
        </button>
      </div>
    </form>

    <p
      v-if="!reviews.length"
      class="py-2 text-sm text-gray-400">{{ t("reviews.empty") }}</p>
    <ul
      v-else
      class="space-y-3">
      <li
        v-for="r in reviews"
        :key="r.id"
        class="rounded-2xl border border-gray-100 p-3 dark:border-white/10">
        <div class="flex items-center gap-2">
          <div class="h-8 w-8 shrink-0 overflow-hidden rounded-full">
            <NetImage :src="author(r)?.photo_url ?? author(r)?.avatar_url ?? null" />
          </div>
          <span class="min-w-0 flex-1 truncate text-sm font-bold text-gray-900 dark:text-white">{{ (typeof author(r) === "string" ? author(r) : author(r)?.name) ?? r.name ?? t("reviews.anonymous") }}</span>
          <StarRating :value="r.rating" />
        </div>
        <p
          v-if="r.comment ?? r.body"
          class="mt-2 text-sm text-gray-700 dark:text-gray-300">{{ r.comment ?? r.body }}</p>
        <p
          v-if="r.created_at"
          class="mt-1 text-xs text-gray-400">{{ formatDate(r.created_at) }}</p>
      </li>
    </ul>
    <button
      v-if="page < lastPage"
      type="button"
      :disabled="loadingMore"
      class="mt-3 w-full rounded-xl border border-gray-200 py-2 text-sm font-semibold text-gray-600 dark:border-white/10 dark:text-gray-300"
      @click="more">{{ t("reviews.show_more") }}</button>
  </section>
</template>
