import { watch } from "vue";
import { defineNuxtPlugin } from "#app";
// `useLoadingIndicator` is absent from `#app`'s barrel in Nuxt 4 — it reaches app
// code only via the auto-import registry, which a layer plugin can't rely on.
// Importing it from `#app` throws at runtime: "does not provide an export named
// 'useLoadingIndicator'". Import it from its own module instead.
import { useLoadingIndicator } from "#app/composables/loading-indicator";
import { apiBusy } from "@ariyatech/dynamic-ui/utils/loadingBar";

// Client-only bridge from the library's in-flight request counter (`apiPending`,
// incremented by core/composables/useTableData + useDynamicForm) to Nuxt's
// <NuxtLoadingIndicator>, so API calls drive the top progress bar. Route
// navigation is already covered by Nuxt itself. Background refreshes the library
// makes (`quietly()`) are left out, so a self-refreshing page shows no bar.
//
// Auto-registered by Nuxt's layer scanning of app/plugins — the host no longer
// needs to list it under nuxt.config `plugins`.
export default defineNuxtPlugin(() => {
  const { start, finish } = useLoadingIndicator();
  // `apiBusy` leaves out the library's quiet requests (a page's live refresh).
  watch(apiBusy, (busy, was) => {
    if (busy && !was) start();
    else if (!busy && was) finish();
  });
});
