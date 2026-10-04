<script setup lang="ts">
/**
 * The branded error screen — 404, 403, 401/419, 500, offline
 * (NUXT_INTEGRATION.md §13).
 *
 * Every app in this family was writing this page again, and every one of them
 * wrote it slightly differently: different copy, a hard-coded brand colour, and
 * usually no distinction between the four statuses that need four different
 * things from the reader. So it lives here, themed off the `--dui-*` hooks like
 * everything else, with the copy going through `tr()` so a host translates it by
 * defining keys rather than by forking the component.
 *
 * ── What it deliberately does NOT do ────────────────────────────────────────
 * It does not redirect, does not clear a cookie, and does not know where the
 * host's login lives. A 401 here renders a "sign in" button and emits
 * `action` — the host decides what that means, because only the host knows
 * which of its portals the browser is on and which cookie holds that portal's
 * token. That split is the same one §10 draws for a failed resolve: this side
 * reports the status faithfully, the host acts on it.
 *
 * ── Why it takes no layout ──────────────────────────────────────────────────
 * A fatal error can come FROM the layout — a malformed sidebar payload is the
 * classic one — and an error page that re-mounts the thing that just threw
 * renders a blank screen instead of the message. So this is a full-height
 * standalone surface, and a host that wants chrome around it wraps it itself.
 */
import { computed } from "vue";
import LucideIcon from "../base/LucideIcon.vue";
import { useDynamicUi } from "../../context";

const props = withDefaults(
	defineProps<{
		/** The HTTP status. Anything unrecognised is treated as a generic failure. */
		status?: number | string;
		/** Overrides the built-in heading for this status. */
		title?: string;
		/** Overrides the built-in body copy. */
		message?: string;
		/** Where "go home" points. Emitted with the `home` action. */
		home?: string;
		/** Hide the retry button on a 5xx (e.g. when the host knows it is fatal). */
		allowRetry?: boolean;
		/**
		 * Technical detail — a stack, a request id. Rendered in a collapsed block,
		 * and ONLY when the host passes it: this is a page an end user sees, and a
		 * framework stack trace on it is both noise and an information leak.
		 */
		details?: string;
	}>(),
	{ allowRetry: true, home: "/" },
);

const emit = defineEmits<{
	/**
	 * A button was pressed. `home` / `retry` / `login` — the host decides what
	 * each one does, for the reasons in the header comment.
	 */
	(e: "action", action: "home" | "retry" | "login"): void;
}>();

const { tr } = useDynamicUi();

const code = computed(() => Number(props.status) || 500);

/**
 * The four cases that need different copy AND a different action.
 *
 * 403 is NOT grouped with 401, and that is the distinction most hand-written
 * error pages miss: on a 401 the caller is unknown and a login form is the
 * answer, while on a 403 the caller is known and merely lacks a permission — so
 * sending them to a login form they are already past just loops them through it.
 */
const kind = computed<"notFound" | "forbidden" | "unauthenticated" | "offline" | "server">(() => {
	if (code.value === 404 || code.value === 410) return "notFound";
	if (code.value === 403) return "forbidden";
	if (code.value === 401 || code.value === 419) return "unauthenticated";
	// 502/503/504 are "the backend is not answering", which is a different thing
	// to tell someone than "the app broke": one is worth retrying in ten seconds.
	if ([502, 503, 504].includes(code.value)) return "offline";
	return "server";
});

const COPY = {
	notFound: {
		icon: "FileQuestion",
		title: ["ui.error_page.not_found_title", "Page not found"],
		message: [
			"ui.error_page.not_found_message",
			"The page you are looking for does not exist, or it has been moved.",
		],
	},
	forbidden: {
		icon: "ShieldX",
		title: ["ui.error_page.forbidden_title", "You do not have access"],
		message: [
			"ui.error_page.forbidden_message",
			"Your account does not have permission to view this page. Ask an administrator if you think this is a mistake.",
		],
	},
	unauthenticated: {
		icon: "LogIn",
		title: ["ui.error_page.session_expired_title", "Your session has expired"],
		message: ["ui.error_page.session_expired_message", "Please sign in again to continue."],
	},
	offline: {
		icon: "CloudOff",
		title: ["ui.error_page.offline_title", "Service unavailable"],
		message: [
			"ui.error_page.offline_message",
			"We could not reach the server. This is usually temporary — try again in a moment.",
		],
	},
	server: {
		icon: "TriangleAlert",
		title: ["ui.error_page.generic_title", "Something went wrong"],
		message: [
			"ui.error_page.generic_message",
			"An unexpected error occurred. Try again, or go back to a page you know works.",
		],
	},
} as const;

const copy = computed(() => COPY[kind.value]);

/**
 * The copy keys live under `ui.error_page.*`. They used to be `ui.error.*`, which no
 * vue-i18n host could translate: hosts already define `ui.error` as a STRING (the
 * package's own "Something went wrong" toast reads it), and a key cannot be both a
 * string and a namespace — so the page stayed in English in every language. The old
 * key is still consulted second, so a host that managed to translate it keeps working.
 */
const copyText = (key: string, fallback: string) =>
	tr(key, tr(key.replace("ui.error_page.", "ui.error."), fallback));

const heading = computed(() => props.title || copyText(copy.value.title[0], copy.value.title[1]));
const body = computed(() => props.message || copyText(copy.value.message[0], copy.value.message[1]));

/** A 4xx is not worth retrying — the same request will fail the same way. */
const canRetry = computed(() => props.allowRetry && code.value >= 500);
</script>

<template>
  <main class="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 dark:bg-gray-900">
    <div class="w-full max-w-md text-center">
      <!-- A soft glow behind a ringed badge, both on the SAME `primary` token as
           everything else — the earlier flat 64px/20px pairing read as a smudge
           rather than a status icon at a glance. Glow is `aria-hidden`; the icon
           alone carries the meaning. -->
      <div class="relative mx-auto flex h-24 w-24 items-center justify-center">
        <span
          class="absolute inset-0 rounded-full bg-primary/15 blur-2xl"
          aria-hidden="true" />
        <span class="relative flex h-24 w-24 items-center justify-center rounded-full bg-primary/10 ring-1 ring-primary/25">
          <LucideIcon
            :name="copy.icon"
            icon-classes="text-primary"
            :size="40"
            class="h-10 w-10" />
        </span>
      </div>

      <p class="mt-8 text-7xl font-black tracking-tight text-primary">
        {{ code }}
      </p>

      <h1 class="mt-3 text-xl font-semibold text-gray-900 dark:text-gray-100">
        {{ heading }}
      </h1>

      <p class="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
        {{ body }}
      </p>

      <!-- The padding is set HERE because `.ui-btn` carries none in any theme:
           sizing is BaseButton's job (its `size` prop), so a bare `ui-btn` renders
           as a label with a background hugging it. BaseButton is not used here
           because its `mx-1` fights the `gap-3` row. -->
      <div class="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          v-if="kind === 'unauthenticated'"
          type="button"
          class="ui-btn ui-btn--primary min-w-[9rem] px-5 py-2.5 text-sm"
          @click="emit('action', 'login')">
          {{ copyText("ui.error_page.sign_in", "Sign in") }}
        </button>

        <button
          v-else
          type="button"
          class="ui-btn ui-btn--primary min-w-[9rem] px-5 py-2.5 text-sm"
          @click="emit('action', 'home')">
          {{ copyText("ui.error_page.go_home", "Go to the home page") }}
        </button>

        <button
          v-if="canRetry"
          type="button"
          class="ui-btn ui-btn--secondary min-w-[9rem] px-5 py-2.5 text-sm"
          @click="emit('action', 'retry')">
          {{ copyText("ui.error_page.retry", "Try again") }}
        </button>
      </div>

      <!-- Collapsed, and only when the host opted in — see the `details` prop. -->
      <details
        v-if="details"
        class="mt-8 text-start">
        <summary class="cursor-pointer text-xs font-medium text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
          {{ copyText("ui.error_page.details", "Technical details") }}
        </summary>
        <pre class="mt-2 max-h-48 overflow-auto rounded-lg bg-gray-100 p-3 text-start text-[11px] leading-relaxed text-gray-600 dark:bg-white/5 dark:text-gray-400">{{ details }}</pre>
      </details>

      <slot />
    </div>
  </main>
</template>
