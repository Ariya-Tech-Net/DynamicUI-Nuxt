import { watch } from "vue";
import { defineNuxtPlugin } from "#app";
// Nuxt 4 does not re-export `useLoadingIndicator` from `#app` (only `#app`'s
// composables/index barrel omits it; it ships as an auto-import). Importing it
// from `#app` throws at runtime: "does not provide an export named
// 'useLoadingIndicator'". Import it from its own module instead.
import { useLoadingIndicator } from "#app/composables/loading-indicator";
import { apiPending } from "@ariyatech/dynamic-ui/utils/loadingBar";

// Client-only bridge from the library's in-flight request counter (`apiPending`,
// incremented by core/composables/useTableData + useDynamicForm) to Nuxt's
// <NuxtLoadingIndicator>, so API calls drive the top progress bar. Route
// navigation is already covered by Nuxt itself.
//
// Auto-registered by Nuxt's layer scanning of app/plugins — the host no longer
// needs to list it under nuxt.config `plugins`.
export default defineNuxtPlugin(() => {
  const { start, finish } = useLoadingIndicator();
  watch(apiPending, (n, o) => {
    if (n > 0 && (o ?? 0) === 0) start();
    else if (n === 0) finish();
  });
});
