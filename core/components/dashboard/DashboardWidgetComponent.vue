<script setup lang="ts">
/**
 * One widget: the card frame, plus whichever renderer its `type` names
 * (NUXT_INTEGRATION.md §12.2).
 *
 * An unknown `type` renders NOTHING — no card, no placeholder. That differs from
 * the chart dispatcher, which does show a message for an unknown `chart`, and the
 * difference is deliberate: an unknown chart kind means a card the reader can see
 * is missing its contents, which needs explaining, while an unknown widget type
 * means a card that was never there. Drawing an empty frame to say "there is
 * something here you cannot see" is worse than the grid simply reflowing.
 */
import { computed } from "vue";
import type { DashboardWidget } from "../../types/DynamicDashboard";
import DashboardWidgetCard from "./DashboardWidgetCard.vue";
import DashboardChart from "./charts/DashboardChart.vue";
import DashboardList from "./DashboardList.vue";
import DashboardCalendar from "./DashboardCalendar.vue";
import ShowTableSection from "../show/ShowTableSection.vue";
import { sanitizeHtml } from "../../utils/sanitizeHtml";

const props = defineProps<{ widget: DashboardWidget }>();

const known = computed(() =>
	["chart", "list", "table", "html", "calendar"].includes(props.widget.type),
);

const safeHtml = computed(() =>
	props.widget.type === "html" ? sanitizeHtml(props.widget.html) : "",
);
</script>

<template>
  <DashboardWidgetCard
    v-if="known"
    :widget="widget">
    <DashboardChart
      v-if="widget.type === 'chart'"
      :widget="widget" />

    <DashboardList
      v-else-if="widget.type === 'list'"
      :widget="widget" />

    <DashboardCalendar
      v-else-if="widget.type === 'calendar'"
      :widget="widget" />

    <!-- The SAME component a show page's table tab uses, on the same payload —
         so badges, money cells, image cells, row tints and remote sorting behave
         identically here and cannot drift between the two screens (§12.5). -->
    <ShowTableSection
      v-else-if="widget.type === 'table'"
      :section="widget.section" />

    <!-- Sanitized above, never `v-html`'d raw: this is JSON a client can put
         anything into, exactly like an §10 `html` page. -->
    <div
      v-else-if="widget.type === 'html'"
      class="dui-html"
      v-html="safeHtml" />
  </DashboardWidgetCard>
</template>
