import { ref } from "vue";

// Shared counter of in-flight requests, used to drive a top loading bar. Pure /
// framework-agnostic (no Nuxt imports) — the host increments/decrements it from
// its HTTP layer and watches `apiPending` to show/hide the bar. Guarded to the
// browser so concurrent SSR requests never share or leak the count.
const isClient = typeof window !== "undefined";

export const apiPending = ref(0);

export const startApiLoad = () => {
  if (isClient) apiPending.value++;
};

export const endApiLoad = () => {
  if (isClient && apiPending.value > 0) apiPending.value--;
};
