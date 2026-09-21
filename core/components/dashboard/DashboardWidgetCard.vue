<script setup lang="ts">
/**
 * The frame every dashboard widget sits in (NUXT_INTEGRATION.md §12.2).
 *
 * Header, optional "view all" link, and the widget itself in the default slot.
 * One component for all five widget types, so a chart, a leaderboard and a block
 * of server markup line up on the same grid with the same header — which is the
 * only reason a server-composed dashboard looks composed rather than assembled.
 */
import { computed } from "vue";
import type { DashboardWidgetBase } from "../../types/DynamicDashboard";
import LucideIcon from "../base/LucideIcon.vue";
import { isExternalLink } from "../../utils/columnCell";
import { useDynamicUi } from "../../context";

const props = defineProps<{ widget: DashboardWidgetBase }>();

const { tr, navigate } = useDynamicUi();

const hasHeader = computed(
	() => Boolean(props.widget.title || props.widget.subtitle || props.widget.link),
);

function openLink(): void {
	if (props.widget.link) navigate(props.widget.link);
}
</script>

<template>
  <section class="dashboard-card flex min-w-0 flex-col p-5">
    <header
      v-if="hasHeader"
      class="mb-5 flex items-start justify-between gap-4">
      <div class="flex min-w-0 items-start gap-3">
        <LucideIcon
          v-if="widget.icon"
          :name="widget.icon"
          icon-classes="text-primary"
          class="mt-0.5 h-5 w-5 shrink-0" />
        <div class="min-w-0">
          <h3
            v-if="widget.title"
            class="truncate text-base font-bold text-gray-900 dark:text-white">
            {{ widget.title }}
          </h3>
          <p
            v-if="widget.subtitle"
            class="mt-0.5 truncate text-sm text-gray-500 dark:text-gray-400">
            {{ widget.subtitle }}
          </p>
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-2">
        <slot name="action" />
        <!-- A button rather than an <a>: `navigate` is the host's router, so an
             internal link stays a client-side transition instead of reloading the
             whole panel. An EXTERNAL link is left to the anchor below, which is
             the one case the router should not handle. -->
        <a
          v-if="widget.link && isExternalLink(widget.link)"
          :href="widget.link"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-1 text-sm font-medium text-primary hover:opacity-80">
          {{ widget.linkLabel || tr("ui.view_all", "View all") }}
          <LucideIcon
            name="ArrowUpRight"
            class="h-3.5 w-3.5" />
        </a>
        <button
          v-else-if="widget.link"
          type="button"
          class="inline-flex items-center gap-1 text-sm font-medium text-primary hover:opacity-80"
          @click="openLink">
          {{ widget.linkLabel || tr("ui.view_all", "View all") }}
          <LucideIcon
            name="ChevronRight"
            class="h-3.5 w-3.5 rtl:rotate-180" />
        </button>
      </div>
    </header>

    <div class="min-w-0 flex-1">
      <slot />
    </div>
  </section>
</template>
