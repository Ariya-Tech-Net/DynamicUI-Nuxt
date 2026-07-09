<script setup lang="ts">

import { TriangleAlert } from "lucide-vue-next";

defineProps<
	{
		message: string | undefined,
		errors?: Record<string, string>
		errorObject?: Record<string, string>
	}>()
</script>

<template>
  <div
    v-if="message"
    class="rounded-md bg-red-100 dark:bg-red-900 p-4 animate-fade-in">
    <div class="flex items-center">
      <div class="flex-shrink-0">
        <TriangleAlert class="h-5 w-5 text-red-700 " />
      </div>
      <div class="mx-2 text-sm font-medium text-red-500 dark:text-red-100">
        <p class="text-lg">
          {{ message }}
        </p>
        <div v-for="(error,key) in errors"
             :key="key"
             class="list-disc ms-3 ">
          <p 
            v-if="key != 'general'"
            class="list-item"
            v-text="error" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>

</style>