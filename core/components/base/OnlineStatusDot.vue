<script setup lang="ts">
import { computed } from "vue";
import { useDynamicUi } from "../../context";

// The presence dot that `->onlineStatus()` hangs beside a value — a table/card/tree
// cell (on its avatar's corner when it has one), a show field, a show-table column
// and the show page header — so a user reads the same everywhere (§3.1, §6.1, §6.3).
//
//   online  → green, pinging      away    → yellow, pinging
//   busy    → red, pinging        offline → gray, still
//
// The value is normalised here rather than trusted: a boolean `is_online` column
// (true/false, 1/0) is the most common thing a backend already has, so it maps to
// online/offline without the host translating it first, and anything unrecognised
// — null included — reads as offline instead of rendering nothing.
//
// Colours are fixed Tailwind classes, not the brand `primary`: presence is a
// traffic-light convention, and a pink "online" dot reads as decoration.
export type OnlineStatus = "online" | "away" | "busy" | "offline";

const props = withDefaults(
	defineProps<{
		value?: unknown;
		/** value → label, from the column/field's `status_labels`. */
		labels?: Record<string, string> | null;
		/** Show the label beside the dot (it is always the tooltip either way). */
		showLabel?: boolean;
		/** Tailwind size classes for the dot. */
		size?: string;
	}>(),
	{ value: null, labels: null, showLabel: true, size: "h-2.5 w-2.5" },
);

const { tr } = useDynamicUi();

const ALIASES: Record<string, OnlineStatus> = {
	online: "online",
	true: "online",
	1: "online",
	active: "online",
	away: "away",
	idle: "away",
	busy: "busy",
	dnd: "busy",
	offline: "offline",
	false: "offline",
	0: "offline",
};

const status = computed<OnlineStatus>(
	() => ALIASES[String(props.value ?? "").trim().toLowerCase()] ?? "offline",
);

const DOT: Record<OnlineStatus, string> = {
	online: "bg-emerald-500",
	away: "bg-amber-400",
	busy: "bg-red-500",
	offline: "bg-gray-400 dark:bg-gray-500",
};

const FALLBACK_LABELS: Record<OnlineStatus, string> = {
	online: "Online",
	away: "Away",
	busy: "Busy",
	offline: "Offline",
};

// The server's label for the RAW value first (it may key its map by `true`/`1`),
// then for the normalised status, then the host's translation, then English.
const label = computed(
	() =>
		props.labels?.[String(props.value)] ??
		props.labels?.[status.value] ??
		tr(`ui.status_${status.value}`, FALLBACK_LABELS[status.value]),
);
</script>

<template>
  <span
    class="inline-flex items-center gap-2"
    :title="label">
    <span
      class="relative inline-flex shrink-0"
      :class="size">
      <!-- The ping is a second dot that scales out and fades; offline stays still. -->
      <span
        v-if="status !== 'offline'"
        class="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 motion-reduce:animate-none"
        :class="DOT[status]" />
      <span
        class="relative inline-flex h-full w-full rounded-full ring-2 ring-white dark:ring-gray-900"
        :class="DOT[status]" />
    </span>
    <span
      v-if="showLabel"
      class="text-sm">{{ label }}</span>
  </span>
</template>
