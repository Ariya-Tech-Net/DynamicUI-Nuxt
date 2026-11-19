<script setup lang="ts">
import { MessageSquare } from "lucide-vue-next";
import { useDynamicUi } from "../../context";
import NetImage from "./NetImage.vue";
import EmptyState from "./EmptyState.vue";
import { chatWhen } from "./chatTime";

// Inbox rows (§18.5): `{id, subject|title, last_message|latest_message,
// last_message_at, unread_count, counterpart | participants[{is_me}]}` — the same
// shape the Flutter twin reads. Rows emit `select`.
defineProps<{ conversations: any[]; activeId?: string | number | null; emptyHint?: string | null }>();
const emit = defineEmits<{ select: [conversation: any] }>();
const { tr: t, config } = useDynamicUi();

const other = (c: any) => c.counterpart ?? (c.participants ?? []).find((p: any) => !p.is_me) ?? null;
const last = (c: any) => c.last_message ?? c.latest_message ?? null;
const unread = (c: any) => Number(c.unread_count) || 0;
</script>

<template>
  <EmptyState
    v-if="!conversations.length"
    :icon="MessageSquare"
    :title="t('chat.no_conversations')"
    :hint="emptyHint" />
  <ul
    v-else
    class="divide-y divide-gray-100 dark:divide-white/5">
    <li
      v-for="c in conversations"
      :key="c.id">
      <button
        type="button"
        class="flex w-full items-center gap-3 px-4 py-3 text-start transition hover:bg-gray-50 dark:hover:bg-white/5"
        :class="String(activeId) === String(c.id) ? 'bg-primary/5' : ''"
        @click="emit('select', c)">
        <div class="h-12 w-12 shrink-0 overflow-hidden rounded-full">
          <NetImage :src="other(c)?.photo_url ?? other(c)?.avatar ?? other(c)?.avatar_url ?? null" />
        </div>
        <div class="min-w-0 flex-1">
          <p
            class="truncate text-sm text-gray-900 dark:text-white"
            :class="unread(c) ? 'font-extrabold' : 'font-semibold'">{{ c.subject ?? c.title ?? other(c)?.name }}</p>
          <p class="truncate text-xs text-gray-500 dark:text-gray-400">{{ last(c)?.body ?? other(c)?.name }}</p>
        </div>
        <div class="flex shrink-0 flex-col items-end gap-1">
          <span class="text-[11px] text-gray-400">{{ chatWhen(c.last_message_at ?? last(c)?.created_at, config.locale, t) }}</span>
          <span
            v-if="unread(c)"
            class="min-w-5 rounded-full bg-primary px-1.5 text-center text-[11px] font-bold text-white">{{ unread(c) > 99 ? "99+" : unread(c) }}</span>
        </div>
      </button>
    </li>
  </ul>
</template>
