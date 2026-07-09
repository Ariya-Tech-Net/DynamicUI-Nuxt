import { defineNuxtPlugin } from "#app";
import Vue3Toastify, { toast } from "vue3-toastify";
import "vue3-toastify/dist/index.css";

// The toast sink behind the library's `notify` service (see plugins/dynamic-ui.ts,
// which resolves `$toast` lazily on each call). Provided by the layer so a fresh
// project gets working success/error toasts with no extra wiring; a host that
// already installs vue3-toastify itself will simply overwrite `$toast` with an
// identical value.
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(Vue3Toastify, { autoClose: 3000 });

  return {
    provide: { toast },
  };
});
