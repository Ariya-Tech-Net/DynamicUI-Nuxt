<script setup lang="ts">
import { Wrench } from "lucide-vue-next";
import { useDynamicUi } from "../../context";

// The web half of the Flutter `AppUpdateGate` (§18.2): a web build is always the
// latest, so only maintenance applies. With `active` the page is covered by the
// brand-coloured notice; otherwise the slot renders untouched.
defineProps<{ active?: boolean; message?: string | null }>();
const emit = defineEmits<{ retry: [] }>();
const { tr: t } = useDynamicUi();
</script>

<template>
  <div
    v-if="active"
    class="flex min-h-dvh flex-col items-center justify-center bg-gradient-to-b from-primary-light via-primary to-primary-dark px-6 text-center text-white">
    <Wrench class="mb-6 size-20" />
    <h1 class="text-2xl font-extrabold">{{ t("app.maintenance") }}</h1>
    <p class="mt-2 max-w-md text-white/80">{{ message || t("app.maintenance_message") }}</p>
    <button
      type="button"
      class="mt-8 rounded-xl bg-white px-6 py-2.5 font-semibold text-primary"
      @click="emit('retry')">{{ t("ui.retry") }}</button>
  </div>
  <slot v-else />
</template>
