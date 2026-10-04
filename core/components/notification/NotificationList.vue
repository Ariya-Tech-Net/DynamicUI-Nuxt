<script setup lang="ts">
import { computed } from "vue";
import { CheckCheck, Inbox, ArrowRight, ExternalLink } from "lucide-vue-next";
import { useDynamicUi } from "../../context";
import { formatDate } from "../../utils/formatDate";
import { notificationLink, isExternalNotificationLink } from "../../utils/notificationLink";

// Notification list shared by the admin / driver / customer inbox pages. The page
// owns data fetching and the read action; this renders, emits the read event, and
// opens the notification's deep-link on click. Translate + navigate come from the
// dynamic-ui host context (useDynamicUi), so the component stays framework-free.
const props = defineProps<{ items: any[]; loading?: boolean }>();
const emit = defineEmits<{ markAll: []; markRead: [item: any] }>();
const { tr: t, navigate, config } = useDynamicUi();

const isUnread = (n: any) => !n.is_read && !n.read_at;
const hasUnread = computed(() => props.items.some(isUnread));

// A notification's resolved click target (null when it links nowhere). Used to
// present an "open" affordance and to gate the pointer cursor + click.
const linkOf = (n: any) => notificationLink(n);
const isExternal = (n: any) => {
  const href = linkOf(n);
  return !!href && isExternalNotificationLink(href);
};

// Click → mark read (via the page) AND open the linked entity (order, etc.).
function openNotification(n: any) {
  emit("markRead", n);
  const href = linkOf(n);
  if (!href) return;
  if (isExternalNotificationLink(href)) {
    window.open(href, "_blank", "noopener,noreferrer");
  } else {
    navigate(href);
  }
}
</script>

<template>
  <section>
    <div class="mb-5 flex items-center justify-between gap-3">
      <h1 class="text-2xl font-bold text-gray-900 dark:text-white">
        {{ t("notifications.title") }}
      </h1>
      <button
        v-if="hasUnread"
        type="button"
        class="inline-flex items-center gap-1.5 rounded-xl bg-primary/10 px-3.5 py-2 text-sm font-semibold text-primary transition hover:bg-primary hover:text-white"
        @click="emit('markAll')">
        <CheckCheck class="h-4 w-4" />
        {{ t("notifications.mark_read") }}
      </button>
    </div>

    <div
      v-if="loading"
      class="flex items-center justify-center py-20">
      <div class="h-10 w-10 animate-spin rounded-full border-b-2 border-primary" />
    </div>

    <div
      v-else-if="!items.length"
      class="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-gray-300 bg-white py-20 text-center dark:border-white/10 dark:bg-gray-800">
      <Inbox class="h-10 w-10 text-gray-300 dark:text-gray-600" />
      <p class="text-sm font-medium text-gray-500 dark:text-gray-400">
        {{ t("notifications.empty") }}
      </p>
    </div>

    <ul
      v-else
      class="space-y-3">
      <li
        v-for="n in items"
        :key="n.id"
        class="rounded-2xl border bg-white p-4 shadow-sm transition dark:bg-gray-800"
        :class="[
          isUnread(n) ? 'border-primary/40' : 'border-gray-100 dark:border-white/10',
          linkOf(n) ? 'cursor-pointer hover:shadow-md hover:border-primary/40' : 'cursor-default',
        ]"
        @click="openNotification(n)">
        <div class="flex items-start gap-3">
          <span
            class="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
            :class="isUnread(n) ? 'bg-primary' : 'bg-transparent'" />
          <div class="min-w-0 flex-1">
            <div class="flex items-start justify-between gap-3">
              <p class="font-semibold text-gray-900 dark:text-white">
                {{ n.title }}
              </p>
              <span class="shrink-0 text-xs text-gray-400">
                {{ n.created_at ? formatDate(n.created_at, config.locale) : "" }}
              </span>
            </div>
            <p
              v-if="n.body"
              class="mt-1 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              {{ n.body }}
            </p>
            <div class="mt-2 flex items-center justify-between gap-2">
              <span
                v-if="n.type_label"
                class="inline-block rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500 dark:bg-white/10 dark:text-gray-400">
                {{ n.type_label }}
              </span>
              <span v-else />
              <!-- "Open" affordance — shown only when the notification links somewhere. -->
              <span
                v-if="linkOf(n)"
                class="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                {{ t("notifications.open", "Open") }}
                <ExternalLink v-if="isExternal(n)" class="h-3.5 w-3.5" />
                <ArrowRight v-else class="h-3.5 w-3.5 rtl:rotate-180" />
              </span>
            </div>
          </div>
        </div>
      </li>
    </ul>
  </section>
</template>
