<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from "vue";
import { MoreHorizontalIcon } from "lucide-vue-next";
import LucideIcon from "./LucideIcon.vue";
import type { ColumnAction } from "../../types/SearchableTable";
import { useDynamicUi } from "../../context";
import { actionClasses } from "../../utils/actionClasses";
import { clipText } from "../../utils/columnCell";

// The controls of a `has_action` cell (§3.3), split by what they ARE:
//
//   - a LABELLED action is the cell's own value made clickable (a name that opens
//     the record) — it renders as TEXT, in ink, and only turns brand colour on hover;
//   - an ICON-ONLY action is a row button (view / edit / delete) — a real 32px button
//     with a hover surface and a tooltip, folded into a "⋯" menu past three.
//
// Both used to be the same bold span in the action's colour, which is how a customers
// table ended up with every name, phone and email in bold brand pink: the default
// action colour IS primary, so "default" rendered as "shout".
//
// The rule for colour: the backend's DEFAULT (`text-primary…`, what every helper
// sends unless told otherwise) carries no intent, so it is held back until hover. A
// colour the backend chose on purpose — `TextDanger` on delete, a green "approve" —
// is a statement, and is shown at rest.
// `maxChars`: the column's `max_chars` — a labelled action (a row's name as a link)
// is cut like any text cell, with the full label as its tooltip.
const props = defineProps<{ actions: ColumnAction[]; maxChars?: number | null }>();
const shownLabel = (action: ColumnAction) => clipText(String(action.label ?? ""), props.maxChars);
const labelTitle = (action: ColumnAction) =>
	shownLabel(action) !== String(action.label ?? "") ? String(action.label) : undefined;

const emit = defineEmits<{
	/** Run this action. The parent owns emit-vs-navigate (and new-tab intents). */
	run: [action: ColumnAction, event: MouseEvent];
}>();

const { tr } = useDynamicUi();

const labelled = computed(() => props.actions.filter((a) => !!a.label));
const iconOnly = computed(() => props.actions.filter((a) => !a.label && !!a.iconName));

/** More than three row buttons is a toolbar, not a cell: keep two, fold the rest. */
const MAX_INLINE = 3;
const inlineIcons = computed(() =>
	iconOnly.value.length > MAX_INLINE ? iconOnly.value.slice(0, MAX_INLINE - 1) : iconOnly.value,
);
const overflowIcons = computed(() =>
	iconOnly.value.length > MAX_INLINE ? iconOnly.value.slice(MAX_INLINE - 1) : [],
);

/** The backend's default colour — primary — says nothing about the action. */
const isDefaultColour = (action: ColumnAction) =>
	!action.tailwindClasses || /^text-primary(?:-\d+)?$/.test(action.tailwindClasses.trim());

/**
 * A label that is just a number — an order count, a stock level — is still a link,
 * but it reads as a figure: tabular digits, and a ZERO greyed out, since "0 orders"
 * links to an empty list and should not look as inviting as "12".
 */
const isNumericLabel = (action: ColumnAction) => /^-?\d+(?:[.,]\d+)?$/.test(String(action.label ?? "").trim());
const isZeroLabel = (action: ColumnAction) => /^-?0+(?:[.,]0+)?$/.test(String(action.label ?? "").trim());

/** Classes for the action's own colour, or none when it is just the default. */
const intentClasses = (action: ColumnAction) => (isDefaultColour(action) ? [] : actionClasses(action));

// The common row buttons get a name without the backend sending one. An icon-only
// control with no accessible name is announced as "button" — and has no tooltip.
const ICON_NAMES: Record<string, [string, string]> = {
	Eye: ["ui.view", "View"],
	Pencil: ["ui.edit", "Edit"],
	PencilLine: ["ui.edit", "Edit"],
	SquarePen: ["ui.edit", "Edit"],
	PenLine: ["ui.edit", "Edit"],
	Edit: ["ui.edit", "Edit"],
	Trash: ["ui.delete", "Delete"],
	Trash2: ["ui.delete", "Delete"],
};
const actionName = (action: ColumnAction): string => {
	if (action.tooltip) return action.tooltip;
	const known = action.iconName ? ICON_NAMES[action.iconName.replace(/Icon$/, "")] : undefined;
	if (known) return tr(known[0], known[1]);
	return action.emitName === "deleteButtonClicked" ? tr("ui.delete", "Delete") : "";
};

// --- overflow menu -------------------------------------------------------------
//
// TELEPORTED and fixed-positioned: the table body scrolls inside an `overflow-auto`
// box, so an absolutely positioned menu on a bottom row was clipped by it.
const menuOpen = ref(false);
const menuStyle = ref<Record<string, string>>({});
const trigger = ref<HTMLElement | null>(null);

function placeMenu() {
	const rect = trigger.value?.getBoundingClientRect();
	if (!rect) return;
	const rtl = getComputedStyle(trigger.value as Element).direction === "rtl";
	const below = window.innerHeight - rect.bottom > 220;
	menuStyle.value = {
		top: below ? `${rect.bottom + 4}px` : "auto",
		bottom: below ? "auto" : `${window.innerHeight - rect.top + 4}px`,
		// Anchored to the trigger's logical END edge, so it opens inward in both directions.
		...(rtl ? { left: `${rect.left}px` } : { right: `${window.innerWidth - rect.right}px` }),
	};
}

function closeMenu() {
	menuOpen.value = false;
	window.removeEventListener("scroll", closeMenu, true);
	window.removeEventListener("resize", closeMenu);
	document.removeEventListener("keydown", onKey);
	document.removeEventListener("pointerdown", onOutside, true);
}
const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeMenu(); };
const onOutside = (e: PointerEvent) => {
	const target = e.target as Node;
	if (!trigger.value?.contains(target) && !(target as Element)?.closest?.("[data-dui-cell-menu]")) closeMenu();
};

async function toggleMenu() {
	if (menuOpen.value) return closeMenu();
	placeMenu();
	menuOpen.value = true;
	await nextTick();
	window.addEventListener("scroll", closeMenu, true);
	window.addEventListener("resize", closeMenu);
	document.addEventListener("keydown", onKey);
	document.addEventListener("pointerdown", onOutside, true);
}
onBeforeUnmount(closeMenu);

function runFromMenu(action: ColumnAction, event: MouseEvent) {
	closeMenu();
	emit("run", action, event);
}
</script>

<template>
  <section class="flex items-center gap-1">
    <!-- Labelled actions: the value itself, as a link. A real <a> when it navigates,
         so middle-/ctrl-click still opens a new tab. -->
    <component
      :is="action.link && !action.emitName ? 'a' : 'button'"
      v-for="(action, i) in labelled"
      :key="`l${i}`"
      :href="action.link && !action.emitName ? action.link : undefined"
      :type="action.link && !action.emitName ? undefined : 'button'"
      class="dui-cell-link inline-flex min-w-0 items-center gap-1.5 text-start font-medium underline-offset-4 transition-colors hover:underline"
      :class="[
        isDefaultColour(action)
          ? (isZeroLabel(action)
            ? 'text-gray-400 decoration-gray-300 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300'
            : 'text-gray-900 decoration-primary/40 hover:text-primary dark:text-gray-100 dark:hover:text-primary-light')
          : intentClasses(action),
        isNumericLabel(action) ? 'tabular-nums' : '',
      ]"
      @click="emit('run', action, $event)">
      <span
        class="truncate"
        :title="labelTitle(action)">{{ shownLabel(action) }}</span>
      <LucideIcon
        v-if="action.iconName"
        :name="action.iconName"
        class="h-4 w-4 shrink-0 opacity-70"
        icon-classes="" />
    </component>

    <!-- Icon-only row buttons. -->
    <button
      v-for="(action, i) in inlineIcons"
      :key="`i${i}`"
      type="button"
      class="dui-row-action ui-tip"
      :class="isDefaultColour(action) ? 'dui-row-action--plain' : intentClasses(action)"
      :data-tip="actionName(action) || undefined"
      :aria-label="actionName(action) || action.iconName"
      @click="emit('run', action, $event)">
      <LucideIcon
        :name="action.iconName as string"
        :size="18"
        icon-classes="" />
    </button>

    <button
      v-if="overflowIcons.length"
      ref="trigger"
      type="button"
      class="dui-row-action dui-row-action--plain ui-tip"
      :data-tip="tr('ui.more', 'More')"
      :aria-label="tr('ui.more', 'More')"
      aria-haspopup="menu"
      :aria-expanded="menuOpen"
      @click="toggleMenu">
      <MoreHorizontalIcon class="h-[18px] w-[18px]" />
    </button>

    <Teleport to="body">
      <div
        v-if="menuOpen"
        data-dui-cell-menu
        role="menu"
        class="fixed z-50 min-w-40 overflow-hidden rounded-xl border border-gray-200 bg-white py-1 shadow-xl dark:border-white/10 dark:bg-gray-800"
        :style="menuStyle">
        <button
          v-for="(action, i) in overflowIcons"
          :key="`m${i}`"
          type="button"
          role="menuitem"
          class="flex w-full items-center gap-2.5 px-3 py-2 text-start text-sm text-gray-700 transition-colors hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-white/10"
          :class="intentClasses(action)"
          @click="runFromMenu(action, $event)">
          <LucideIcon
            :name="action.iconName as string"
            :size="16"
            icon-classes="" />
          <span>{{ actionName(action) || action.iconName }}</span>
        </button>
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
.dui-row-action {
  @apply relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors
    hover:bg-gray-900/[0.06] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40
    dark:hover:bg-white/10;
}
/* Default-coloured buttons sit back in gray and take the brand only on hover. */
.dui-row-action--plain {
  @apply text-gray-500 hover:text-primary dark:text-gray-400 dark:hover:text-primary-light;
}
</style>
