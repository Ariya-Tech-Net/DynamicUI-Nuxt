<script setup lang="ts">
import { onMounted, ref, computed } from "vue";

// Framework-agnostic Google reCAPTCHA v2 widget (no Nuxt deps — part of the
// dynamic-ui library). The host passes the public `siteKey`; the component
// loads the reCAPTCHA script once, renders the widget, and v-models the
// verification token (empty string when unsolved / expired). Backend MUST verify
// the token with Google — this only collects it.
const props = withDefaults(
  defineProps<{
    siteKey: string;
    modelValue?: string;
    theme?: "light" | "dark";
    size?: "normal" | "compact";
    locale?: string;
  }>(),
  { modelValue: "", theme: "light", size: "normal", locale: "en" },
);

const emit = defineEmits<{
  "update:modelValue": [token: string];
  verified: [token: string];
  expired: [];
  error: [];
}>();

const container = ref<HTMLElement | null>(null);
let widgetId: number | null = null;
let scriptPromise: Promise<any> | null = null;

// The Google widget shows nothing until its script + iframe load; show a shimmer
// placeholder (sized to the widget) until the checkbox actually renders.
const loading = ref(true);
const boxStyle = computed(() =>
  props.size === "compact"
    ? { width: "164px", height: "144px" }
    : { width: "304px", height: "78px" },
);

function loadScript(): Promise<any> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  const w = window as any;
  if (w.grecaptcha && w.grecaptcha.render) return Promise.resolve(w.grecaptcha);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById("recaptcha-api");
    if (existing) {
      const timer = setInterval(() => {
        if (w.grecaptcha && w.grecaptcha.render) {
          clearInterval(timer);
          resolve(w.grecaptcha);
        }
      }, 100);
      return;
    }
    const s = document.createElement("script");
    s.id = "recaptcha-api";
    s.src = `https://www.google.com/recaptcha/api.js?render=explicit&hl=${props.locale}`;
    s.async = true;
    s.defer = true;
    s.onload = () => {
      if (w.grecaptcha && w.grecaptcha.ready) w.grecaptcha.ready(() => resolve(w.grecaptcha));
      else resolve(w.grecaptcha);
    };
    s.onerror = () => reject(new Error("failed to load reCAPTCHA"));
    document.head.appendChild(s);
  });
  return scriptPromise;
}

async function renderWidget() {
  if (!props.siteKey || !container.value) return;
  try {
    const grecaptcha = await loadScript();
    widgetId = grecaptcha.render(container.value, {
      sitekey: props.siteKey,
      theme: props.theme,
      size: props.size,
      callback: (token: string) => {
        emit("update:modelValue", token);
        emit("verified", token);
      },
      "expired-callback": () => {
        emit("update:modelValue", "");
        emit("expired");
      },
      "error-callback": () => {
        emit("update:modelValue", "");
        emit("error");
      },
    });
    loading.value = false;
  } catch (e) {
    loading.value = false;
    console.error("[recaptcha]", e);
    emit("error");
  }
}

function reset() {
  const w = window as any;
  if (widgetId !== null && w.grecaptcha) {
    w.grecaptcha.reset(widgetId);
    emit("update:modelValue", "");
  }
}

defineExpose({ reset });
onMounted(renderWidget);
</script>

<template>
  <div>
    <div
      class="relative"
      :style="boxStyle">
      <div
        ref="container"
        class="g-recaptcha" />
      <!-- Shimmer placeholder while the reCAPTCHA script/iframe loads -->
      <div
        v-if="loading"
        class="recaptcha-skeleton absolute inset-0"
        aria-hidden="true" />
    </div>
  </div>
</template>

<style scoped>
.recaptcha-skeleton {
  border-radius: 4px;
  background: linear-gradient(
    100deg,
    rgba(128, 128, 128, 0.1) 30%,
    rgba(128, 128, 128, 0.22) 50%,
    rgba(128, 128, 128, 0.1) 70%
  );
  background-size: 200% 100%;
  animation: recaptcha-shimmer 1.4s ease-in-out infinite;
}
@keyframes recaptcha-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}
</style>
