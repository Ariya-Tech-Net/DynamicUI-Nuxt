<script setup lang="ts">
import { inject } from "vue";
import type { ShowAction } from "../../types/DynamicShow";
import { SHOW_ACTION } from "../../composables/useDynamicShow";
import LucideIcon from "../base/LucideIcon.vue";
import { actionClasses } from "../../utils/actionClasses";

const props = defineProps<{ action: ShowAction }>();

// Dispatch is provided by DynamicShowComponent (emit vs link/navigate logic).
const dispatch = inject(SHOW_ACTION, null);
const onClick = () => dispatch?.(props.action);
</script>

<template>
  <button
    type="button"
    class="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm font-semibold text-gray-700 shadow-sm transition-colors hover:bg-gray-50 dark:border-white/10 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10"
    :class="actionClasses(action)"
    @click="onClick">
    <LucideIcon
      v-if="action.icon"
      :name="action.icon"
      icon-classes=""
      class="h-4 w-4" />
    <span>{{ action.label }}</span>
  </button>
</template>
