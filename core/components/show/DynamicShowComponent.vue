<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, provide, ref, watch } from "vue";
import type { DynamicShow, ShowAction, ShowCustomSection } from "../../types/DynamicShow";
import { SHOW_ACTION, SHOW_REFRESH } from "../../composables/useDynamicShow";
import { initialTabKey, withTabHash, writeTabHash } from "../../utils/tabHash";
import { iconImageSrc, iconLucideName } from "../../utils/iconSource";
import { backgroundStyle } from "../../utils/background";
import { useDynamicUi } from "../../context";
import LucideIcon from "../base/LucideIcon.vue";
import BaseModal from "../base/BaseModal.vue";
import DynamicFormComponent from "../form/DynamicFormComponent.vue";
import { useDynamicForm } from "../../composables/useDynamicForm";
import ShowActionButton from "./ShowActionButton.vue";
import ShowKeyValueSection from "./ShowKeyValueSection.vue";
import ShowListSection from "./ShowListSection.vue";
import ShowTableSection from "./ShowTableSection.vue";
import OnlineStatusDot from "../base/OnlineStatusDot.vue";
import DynamicDeleteModal from "../table/DynamicDeleteModal.vue";

const props = withDefaults(
	defineProps<{
		show: DynamicShow | null | undefined;
		loading?: boolean;
	}>(),
	{ loading: false },
);

const emit = defineEmits<{
	// `emitName` actions bubble to the host (confirm + call + refresh).
	action: [action: ShowAction];
	// Requested after a successful method-link call so the host can re-fetch.
	refresh: [];
	// Fired after the shared delete-confirmation modal deletes the record.
	deleted: [];
	// A `table` section's interactive cell (§6.2) was tapped — bubbles its
	// event name + the row's raw value (+ the whole row) to the host.
	cellEmit: [name: string, value: unknown, row: Record<string, unknown>];
}>();

const { navigate, http, notify, tr, customComponent } = useDynamicUi();

/**
 * The component the HOST registered for a custom SECTION, if any.
 *
 * The #custom-section slot still wins; this is its fallback, so a show
 * page needs no host wrapper just to render a server-declared widget.
 */
const registeredCustomSection = (section: ShowCustomSection) =>
	customComponent(section?.component);

// The page's `icon` carries EITHER a Lucide name or an image URL (§6.0) — the
// backend types it `LucideIcons|string|null` and emits whichever it was given.
// Only the Lucide branch was ever rendered, so a page handed a photo URL showed
// an empty avatar box. Both now feed the SAME 14×14 slot, so a page with a
// product photo and a page with a glyph line up identically.
const headerImage = computed(() => iconImageSrc(props.show?.icon));
const headerIcon = computed(() => iconLucideName(props.show?.icon));

// An optional page backdrop — a brand colour or an image (§6.7). The value is
// validated in utils/background before it reaches the style attribute. When one
// IS set the page becomes a padded, rounded panel: content sitting flush against
// a coloured edge reads as a rendering bug rather than a design.
const pageBackground = computed(() => backgroundStyle(props.show?.background));

const tabs = computed(() => props.show?.tabs ?? []);
const activeKey = ref<string | null>(null);
const activeTab = computed(
	() => tabs.value.find((t) => t.key === activeKey.value) ?? tabs.value[0],
);

// Deep-link support: the URL hash selects the open tab, e.g.
// `/stores/9/show#orders` opens the "orders" tab (utils/tabHash.ts). Keeping it
// in sync also lets an action that navigates away carry the tab with it, so
// "Edit" opens the SAME tab of the edit form.
const selectTab = (key: string | null) => {
	activeKey.value = key;
	writeTabHash(key);
};

// On (re)load, open the tab named in the hash if it exists, else the first tab.
watch(
	() => props.show,
	(val) => {
		activeKey.value = initialTabKey(val?.tabs ?? []);
	},
	{ immediate: true },
);

// `useDynamicShow()` publishes its own re-fetch (see SHOW_REFRESH). When the
// host used the composable — the documented wiring — every action that mutates
// the record can pull fresh data itself, so the page never sits on the state it
// had BEFORE the action. The `refresh` emit is still fired for hosts that fetch
// the page some other way.
const injectedRefresh = inject(SHOW_REFRESH, null);
const requestRefresh = () => {
	emit("refresh");
	void injectedRefresh?.();
};

// ---------------------------------------------------------------------------
// Live refresh (`refreshInterval`, §6.8) — the dashboard's rule: seconds, a 5s
// floor, paused while the tab is hidden, an immediate refresh when it is shown
// again. Each refresh returns the NEW descriptor, so the server ends the polling
// simply by leaving `refreshInterval` out once the record has settled.
// ---------------------------------------------------------------------------
const intervalMs = computed(() => {
	const seconds = Number(props.show?.refreshInterval);
	return Number.isFinite(seconds) && seconds > 0 ? Math.max(seconds, 5) * 1000 : 0;
});
let pollTimer: ReturnType<typeof setInterval> | undefined;
const pollNow = () => {
	if (!document.hidden && !formModalOpen.value) requestRefresh();
};
const onVisibility = () => {
	if (!document.hidden) pollNow();
};
function stopPolling(): void {
	if (pollTimer) clearInterval(pollTimer);
	pollTimer = undefined;
	if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisibility);
}
function startPolling(): void {
	stopPolling();
	if (!intervalMs.value || typeof document === "undefined") return;
	pollTimer = setInterval(pollNow, intervalMs.value);
	document.addEventListener("visibilitychange", onVisibility);
}
onMounted(startPolling);
onBeforeUnmount(stopPolling);
watch(intervalMs, startPolling);

const isExternal = (link: string) =>
	/^https?:\/\//.test(link) &&
	(typeof window === "undefined" || !link.startsWith(window.location.origin));

const toInternal = (link: string): string => {
	try {
		const url = new URL(link);
		return url.origin === window.location.origin
			? url.pathname + url.search + url.hash
			: link;
	} catch {
		return link;
	}
};

// A GET link whose path ends in "/form" returns a DynamicForm to render in a
// modal (e.g. the order page's Assign-driver / Change-status actions) rather than
// a page to navigate to (NUXT_INTEGRATION.md §6.4). A POST/PUT/DELETE link is
// called directly (e.g. Accept / Reject); an `emitName` bubbles to the host.
const actionForm = useDynamicForm();
const formModalOpen = ref(false);
const formTitle = computed(() => actionForm.dynamicFormData.value?.formTitle ?? "");
const actionFormLoading = computed(() => actionForm.formState.value.isLoading);

const isFormLink = (link: string) => /\/form(?:[/?#]|$)/.test(link);

// Shared delete-confirmation modal (the same one the tables use) — replaces the
// host's native confirm() prompt for the delete action.
const isDeleteModalOpen = ref(false);
const deleteLink = ref("");

// After a successful delete, go back to the list — but only when the delete
// removed THIS record, i.e. it was one of the page's own header actions. A
// delete on a row of a table section (a student taken out of a class, a line
// removed from an order) leaves the record standing, so the page re-fetches and
// stays where it is. The show route is "…/<id>/show" (admin/driver) — strip
// that tail to get the resource list path.
const onDeleted = () => {
	isDeleteModalOpen.value = false;
	const deletedThisRecord = (props.show?.actions ?? []).some((a: ShowAction) => a.link === deleteLink.value);
	if (!deletedThisRecord) {
		requestRefresh();
		return;
	}
	emit("deleted");
	if (typeof window === "undefined") return;
	const path = window.location.pathname;
	let listPath = path.replace(/\/[^/]+\/show\/?$/, "");
	if (listPath === path) listPath = path.replace(/\/[^/]+\/?$/, "");
	if (listPath && listPath !== path) navigate(listPath);
};

const handleAction = async (action: ShowAction) => {
	// A delete action carries emitName "deleteButtonClicked" + a DELETE `link`
	// (§6.4). Open the shared confirmation modal instead of bubbling to the host's
	// confirm() prompt — same UX as the table delete.
	if (action.emitName === "deleteButtonClicked" && action.link) {
		deleteLink.value = action.link;
		isDeleteModalOpen.value = true;
		return;
	}
	if (action.emitName) {
		emit("action", action);
		return;
	}
	if (!action.link) {
		return;
	}
	const method = action.method ?? "GET";
	if (method === "GET") {
		if (isFormLink(action.link)) {
			formModalOpen.value = true;
			await actionForm.fetchFormConfig(action.link);
			return;
		}
		if (isExternal(action.link)) {
			window.open(action.link, "_blank", "noopener,noreferrer");
		} else {
			// Carry the open tab onto the destination: "Edit" from `…/show#records`
			// goes to `…/edit#records`, so the edit form opens the tab the user was
			// on rather than tab #1. A link with its own hash wins (utils/tabHash.ts).
			navigate(withTabHash(toInternal(action.link)));
		}
		return;
	}
	try {
		await http(action.link, { method });
		notify.success(tr("ui.done", "Done"));
		requestRefresh();
	} catch {
		notify.error(tr("ui.error", "Something went wrong"));
	}
};

// Modal form submitted successfully → close and re-fetch the page.
const onActionFormSuccess = () => {
	formModalOpen.value = false;
	requestRefresh();
};
provide(SHOW_ACTION, handleAction);
</script>

<template>
  <div
    v-if="loading"
    class="flex items-center justify-center py-20 text-gray-400">
    <LucideIcon
      name="LoaderCircle"
      icon-classes="text-primary"
      class="h-8 w-8 animate-spin" />
  </div>

  <div
    v-else-if="show"
    class="space-y-6"
    :class="pageBackground ? 'rounded-2xl p-4 sm:p-6' : ''"
    :style="pageBackground">
    <!-- Header -->
    <header class="flex flex-wrap items-start justify-between gap-4">
      <div class="flex items-center gap-4">
        <!-- Avatar slot: an image URL or a Lucide glyph, same 14×14 box either way.
             The primary tint exists to sit BEHIND a glyph; an image fills the slot
             itself, so it gets a neutral backdrop that only shows through a
             transparent logo's edges. -->
        <div
          v-if="headerImage || headerIcon"
          class="relative shrink-0">
          <div
            class="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl"
            :class="headerImage ? 'bg-gray-100 dark:bg-white/5' : 'bg-primary/10 text-primary'">
            <img
              v-if="headerImage"
              :src="headerImage"
              alt=""
              class="h-full w-full object-cover">
            <LucideIcon
              v-else-if="headerIcon"
              :name="headerIcon"
              class="h-7 w-7" />
          </div>
          <!-- Presence (`->onlineStatus()`) sits on the avatar's corner. -->
          <OnlineStatusDot
            v-if="show.status !== undefined"
            :value="show.status"
            :labels="show.status_labels"
            :show-label="false"
            size="h-3.5 w-3.5"
            class="absolute -bottom-1 -end-1" />
        </div>
        <div>
          <h1 class="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white">
            <!-- No avatar ⇒ the dot leads the title instead. -->
            <OnlineStatusDot
              v-if="show.status !== undefined && !(headerImage || headerIcon)"
              :value="show.status"
              :labels="show.status_labels"
              :show-label="false"
              size="h-3 w-3" />
            {{ show.title }}
          </h1>
          <p
            v-if="show.subtitle"
            class="text-sm text-gray-500 dark:text-gray-400">
            {{ show.subtitle }}
          </p>
        </div>
      </div>
      <div
        v-if="show.actions?.length"
        class="flex flex-wrap items-center gap-2">
        <ShowActionButton
          v-for="(a, i) in show.actions"
          :key="i"
          :action="a" />
      </div>
    </header>

    <!-- Tabs (hidden for a single-tab page) -->
    <nav
      v-if="tabs.length > 1"
      class="flex flex-wrap gap-1 border-b border-gray-200 dark:border-white/10">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        class="-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors"
        :class="tab.key === activeTab?.key
          ? 'border-primary text-primary'
          : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'"
        @click="selectTab(tab.key)">
        <LucideIcon
          v-if="tab.icon"
          :name="tab.icon"
          :icon-classes="tab.key === activeTab?.key ? 'text-primary' : 'text-gray-400'"
          class="h-4 w-4" />
        {{ tab.label }}
        <span
          v-if="tab.count != null"
          class="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-bold text-gray-600 dark:bg-white/10 dark:text-gray-300">{{ tab.count }}</span>
      </button>
    </nav>

    <!-- Active tab sections -->
    <div
      v-if="activeTab"
      class="space-y-6">
      <template
        v-for="(section, i) in activeTab.sections"
        :key="i">
        <ShowKeyValueSection
          v-if="section.type === 'key_value'"
          :section="section" />
        <ShowListSection
          v-else-if="section.type === 'list'"
          :section="section" />
        <ShowTableSection
          v-else-if="section.type === 'table'"
          :section="section"
          @cell-emit="(name, value, row) => emit('cellEmit', name, value, row)" />
        <!-- Custom section (type "custom"): the library renders nothing — it exposes
             a scoped slot carrying the section (its `component` tag and any
             `componentProps`). The host drops in whatever component it likes. -->
        <slot
          v-else-if="section.type === 'custom'"
          name="custom-section"
          :section="(section as ShowCustomSection)">
          <!-- Same deal as the form's custom field: the host's slot wins, and a
               registered component is the fallback so a show page needs no host
               wrapper at all. -->
          <component
            :is="registeredCustomSection(section as ShowCustomSection)"
            v-if="registeredCustomSection(section as ShowCustomSection)"
            :section="(section as ShowCustomSection)" />
        </slot>
      </template>
    </div>
  </div>

  <!-- Action form modal: a "…/form" GET action loads a DynamicForm here (§6.4).
       scroll-body=false so a select's dropdown (vue-multiselect) can pop out of
       the modal instead of being clipped by an overflow-y-auto body. -->
  <BaseModal
    v-if="formModalOpen"
    v-model="formModalOpen"
    :title="formTitle"
    size="lg"
    :scroll-body="false">
    <div
      v-if="actionFormLoading"
      class="flex items-center justify-center py-12 text-gray-400">
      <LucideIcon
        name="LoaderCircle"
        icon-classes="text-primary"
        class="h-7 w-7 animate-spin" />
    </div>
    <DynamicFormComponent
      v-else
      :dynamic-form="actionForm"
      :redirect-on-success="false"
      :hide-title="true"
      :show-cancel-button="false"
      @success="onActionFormSuccess"
      @cancel="formModalOpen = false">
      <!-- The action form is rendered by this component, not the host, so the host
           cannot reach it directly — expose its #custom slot here and forward it,
           or a `custom` field in an action form renders nothing (§2.13). -->
      <template
        v-if="$slots.custom"
        #custom="slotProps">
        <slot
          name="custom"
          v-bind="slotProps" />
      </template>
    </DynamicFormComponent>
  </BaseModal>

  <!-- Shared delete confirmation modal (same as the tables) -->
  <DynamicDeleteModal
    v-if="isDeleteModalOpen"
    :is-open="isDeleteModalOpen"
    :delete-link="deleteLink"
    @deleted="onDeleted"
    @close="isDeleteModalOpen = false" />
</template>
