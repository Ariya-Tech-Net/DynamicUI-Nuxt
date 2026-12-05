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

// Requests the LIBRARY makes in the background — a show page's or a dashboard's
// live refresh every few seconds — are counted here as well as in `apiPending`
// (the host's HTTP layer still counts every request it sends). The bar shows only
// while something OTHER than those is in flight: a page that refreshes itself
// must not flash a progress bar each time, any more than it may blank itself.
export const apiQuiet = ref(0);

/** True while a request the user is waiting on is in flight (not a quiet one). */
export const apiBusy = () => apiPending.value - apiQuiet.value > 0;

/** Run `request` as a quiet (background) request: it never lights the bar. */
export const quietly = async <T>(request: () => Promise<T>): Promise<T> => {
  if (!isClient) return request();
  apiQuiet.value++;
  try {
    return await request();
  } finally {
    apiQuiet.value--;
  }
};
