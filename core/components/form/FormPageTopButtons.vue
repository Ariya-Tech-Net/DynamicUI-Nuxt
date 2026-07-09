<script setup lang="ts">
import { ArrowLeftIcon, SaveIcon } from "lucide-vue-next";
import BaseButton from "./BaseButton.vue";
import { useDynamicUi } from "../../context";

const { tr: t, navigateBack } = useDynamicUi();
withDefaults(
  defineProps<{
    isCreate?: boolean;
    isLoading?: boolean;
  }>(),
  {
    isCreate: true,
    isLoading: false,
  },
);
defineEmits(["submitButtonClicked"]);
</script>

<template>
  <div class="flex items-center justify-between space-x-4 mb-4">
    <BaseButton variant="secondary"
                @click="navigateBack()">
      <ArrowLeftIcon class="me-2 rtl:rotate-180" />
      <p>{{ t("ui.back") }}</p>
    </BaseButton>
    <BaseButton
      variant="primary"
      :is-loading="isLoading"
      @click="$emit('submitButtonClicked')">
      <SaveIcon class="me-2" />
      <p>{{ t("ui.create") }}</p>
    </BaseButton>
  </div>
</template>

<style scoped></style>
