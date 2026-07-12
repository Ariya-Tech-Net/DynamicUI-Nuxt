<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { Bell, BellRing, Check, Inbox, ArrowRight } from "lucide-vue-next";
import { useDynamicUi } from "../../context";
import { notificationLink, isExternalNotificationLink } from "../../utils/notificationLink";
import { fcmPermission, enableFcm, getFcmTokenIfPermitted } from "../../utils/fcm";

// Top-bar notifications bell with an in-place dropdown, unread badge, "mark all
// read", per-item deep-link, and an optional "enable push" button (FCM).
//
// Host-specific concerns (which portal, which endpoints, auth, Firebase config)
// are passed in as props so the component stays framework-agnostic — it fetches
// through the injected `http` service and never reaches for Nuxt internals. The
// host decides the API URLs (usually from its own endpoint catalogue) and gates
// visibility on auth via `hasAuth`.
const props = withDefaults(
  defineProps<{
    // Which edge the dropdown opens from: "end" (default) for a top-bar bell,
    // "start" for a bell pinned to a sidebar edge (opens toward the content).
    align?: "start" | "end";
    // Which way the dropdown opens: "bottom" (default) for a top-bar bell,
    // "top" for a bell sitting at the bottom of a sidebar — where a downward
    // panel would fall off the viewport.
    side?: "top" | "bottom";
    // Host gates auth: the bell renders and fetches only when true.
    hasAuth?: boolean;
    // GET endpoint returning the notifications list.
    listUrl?: string;
    // POST endpoint that marks every notification read.
    markAllUrl?: string;
    // POST endpoint template that marks one read; ":notification_id" is replaced.
    markReadUrl?: string;
    // Optional POST endpoint that registers the FCM device token ({ device_token }).
    registerDeviceUrl?: string;
    // Firebase web config (apiKey, projectId, vapidKey, …). When absent/empty the
    // "enable push" button is hidden and the bell is list-only.
    firebaseConfig?: Record<string, any>;
    // Where "view all" navigates.
    viewAllTo?: string;
  }>(),
  {
    align: "end",
    side: "bottom",
    hasAuth: true,
    viewAllTo: "/notifications",
  },
);

const { tr: t, http, navigate, notify } = useDynamicUi();
const fb = computed(() => props.firebaseConfig ?? {});

// Anchoring.
//
// side="bottom" (a top-bar bell): mobile gets a fixed full-width sheet, because a
// bell in a header is nowhere near a screen edge and an anchored panel would run
// off it. sm+ anchors under the bell, aligned by `align`.
//
// side="top" (a bell in DuiSidebar's #footer-controls): anchored at every
// breakpoint. The default downward panel would open past the bottom of the
// viewport and be unreachable; and unlike a header bell this one *is* at a screen
// edge, with the whole column above it free — so the fixed mobile sheet buys
// nothing and would only risk covering the bell it belongs to.
const dropsUp = computed(() => props.side === "top");
const panelClass = computed(() =>
  dropsUp.value
    ? ["absolute bottom-full mb-2 w-80 max-w-[calc(100vw-2rem)]", props.align === "start" ? "start-0" : "end-0"]
    : [
        "fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:top-full sm:mt-2 sm:w-80 sm:max-w-[calc(100vw-2rem)]",
        props.align === "start" ? "sm:start-0" : "sm:end-0",
      ],
);
// Slide out of the edge it opens from.
const offscreenClass = computed(() => (dropsUp.value ? "translate-y-1 opacity-0" : "-translate-y-1 opacity-0"));

const isOpen = ref(false);
const isEnabling = ref(false);
const loading = ref(false);
const items = ref<any[]>([]);

const isUnread = (n: any) => !n.is_read && !n.read_at;
const unreadCount = computed(() => items.value.filter(isUnread).length);

async function load() {
  const url = props.listUrl;
  if (!props.hasAuth || !url) return;
  loading.value = true;
  try {
    const res: any = await http(url);
    items.value = res.notifications?.data ?? res.notifications ?? res.data ?? [];
  } catch {
    items.value = [];
  } finally {
    loading.value = false;
  }
}

async function markAll() {
  const url = props.markAllUrl;
  if (!url) return;
  try {
    await http(url, { method: "POST" });
    items.value.forEach((n) => {
      n.is_read = true;
      n.read_at = n.read_at ?? "1";
    });
  } catch {
    // ignore
  }
}

function markOne(n: any) {
  isOpen.value = false; // close the dropdown
  // Mark read optimistically + fire the request without blocking navigation.
  const markUrl = props.markReadUrl;
  if (isUnread(n) && markUrl) {
    n.is_read = true;
    http(markUrl.replace(":notification_id", n.id), { method: "POST" }).catch(() => {});
  }
  const href = notificationLink(n);
  if (!href) return;
  if (isExternalNotificationLink(href)) {
    window.open(href, "_blank", "noopener,noreferrer");
  } else {
    navigate(href);
  }
}

// POST the device token to the backend so push works immediately — not only on
// the next sign-in. Silent and non-fatal: if it fails we just retry next load.
async function syncDeviceToken(token?: string | null) {
  const url = props.registerDeviceUrl;
  if (!props.hasAuth || !url) return;
  const deviceToken = token ?? (await getFcmTokenIfPermitted(fb.value));
  if (!deviceToken) return;
  try {
    await http(url, {
      method: "POST",
      body: { device_token: deviceToken },
    });
  } catch {
    // ignore — token will be re-sent on the next load / enable
  }
}

async function enable() {
  isEnabling.value = true;
  try {
    const token = await enableFcm(fb.value);
    if (fcmPermission.value === "denied") {
      notify.error(t("notifications.denied", "Notifications are blocked in your browser."));
      return;
    }
    if (token) {
      // Register straight away rather than waiting for the next login — this is
      // the chicken-and-egg case where permission is granted only after sign-in.
      await syncDeviceToken(token);
      notify.success(t("notifications.enabled", "Push notifications enabled."));
    }
  } finally {
    isEnabling.value = false;
  }
}

const timeAgo = (n: any) => {
  const ts = n.created_at ? new Date(n.created_at).getTime() : Date.now();
  const s = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
};

function goViewAll() {
  isOpen.value = false;
  navigate(props.viewAllTo);
}

// Refetch when the panel opens; initial load on mount (client) if signed in.
watch(isOpen, (open) => {
  if (open) load();
});
onMounted(() => {
  if (props.hasAuth) {
    load();
    // Keep the backend's device token current for users who already granted
    // permission (token rotation, or permission granted on a previous session
    // without a subsequent re-login). No-ops silently when not yet permitted.
    syncDeviceToken();
  }
});
</script>

<template>
  <div
    v-if="hasAuth"
    class="relative">
    <button
      type="button"
      class="relative flex h-9 w-9 items-center justify-center rounded-full text-gray-600 transition hover:bg-primary/10 hover:text-primary dark:text-gray-300"
      :aria-label="t('notifications.title', 'Notifications')"
      @click="isOpen = !isOpen">
      <BellRing
        v-if="unreadCount"
        class="h-5 w-5" />
      <Bell
        v-else
        class="h-5 w-5" />
      <span
        v-if="unreadCount"
        class="absolute -end-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
        {{ unreadCount > 9 ? "9+" : unreadCount }}
      </span>
    </button>

    <!-- Backdrop -->
    <div
      v-if="isOpen"
      class="fixed inset-0 z-40"
      @click="isOpen = false" />

    <!-- Dropdown -->
    <transition
      enter-active-class="transition duration-150 ease-out"
      :enter-from-class="offscreenClass"
      leave-active-class="transition duration-100 ease-in"
      :leave-to-class="offscreenClass">
      <div
        v-if="isOpen"
        class="z-50 overflow-hidden rounded-2xl border border-gray-200 bg-white text-start shadow-xl dark:border-white/10 dark:bg-gray-800"
        :class="panelClass">
        <div class="flex items-center justify-between border-b border-gray-100 px-4 py-3 dark:border-white/10">
          <p class="font-semibold text-gray-900 dark:text-white">
            {{ t("notifications.title", "Notifications") }}
          </p>
          <button
            v-if="unreadCount"
            type="button"
            class="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            @click="markAll">
            <Check class="h-3.5 w-3.5" />
            {{ t("notifications.mark_read", "Mark all read") }}
          </button>
        </div>

        <!-- Enable push (only when FCM is configured) -->
        <div
          v-if="fb.apiKey && fcmPermission !== 'granted' && fcmPermission !== 'unsupported'"
          class="border-b border-gray-100 px-4 py-3 dark:border-white/10">
          <button
            type="button"
            :disabled="isEnabling"
            class="w-full rounded-xl bg-gradient-to-r from-primary to-primary-dark px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-primary/30 transition hover:shadow-lg disabled:opacity-60"
            @click="enable">
            {{ t("notifications.enable", "Enable push notifications") }}
          </button>
        </div>

        <!-- List -->
        <div class="max-h-80 overflow-y-auto">
          <div
            v-if="!items.length"
            class="flex flex-col items-center justify-center gap-2 px-4 py-10 text-gray-400">
            <Inbox class="h-8 w-8 opacity-60" />
            <p class="text-sm">
              {{ t("notifications.empty", "No notifications yet") }}
            </p>
          </div>
          <ul
            v-else
            class="divide-y divide-gray-100 dark:divide-white/5">
            <li
              v-for="n in items"
              :key="n.id"
              class="cursor-pointer px-4 py-3 transition hover:bg-gray-50 dark:hover:bg-white/5"
              :class="isUnread(n) ? 'bg-primary/5' : ''"
              @click="markOne(n)">
              <div class="flex items-start justify-between gap-2">
                <p class="font-medium text-gray-900 dark:text-white">
                  {{ n.title }}
                </p>
                <span class="shrink-0 text-xs text-gray-400">{{ timeAgo(n) }}</span>
              </div>
              <p
                v-if="n.body"
                class="mt-0.5 text-sm text-gray-600 dark:text-gray-300">
                {{ n.body }}
              </p>
            </li>
          </ul>
        </div>

        <!-- View all -->
        <button
          type="button"
          class="flex w-full items-center justify-center gap-1.5 border-t border-gray-100 px-4 py-3 text-sm font-semibold text-primary hover:bg-primary/5 dark:border-white/10"
          @click="goViewAll">
          {{ t("notifications.view_all", "View all") }}
          <ArrowRight class="h-4 w-4 rtl:rotate-180" />
        </button>
      </div>
    </transition>
  </div>
</template>
