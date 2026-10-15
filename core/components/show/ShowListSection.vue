<script setup lang="ts">
import type { ShowListSection } from "../../types/DynamicShow";
import ShowField from "./ShowField.vue";
import ShowActionButton from "./ShowActionButton.vue";
import LucideIcon from "../base/LucideIcon.vue";

defineProps<{ section: ShowListSection }>();
</script>

<template>
  <section class="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5 dark:border-white/10 dark:bg-white/[0.03]">
    <header
      v-if="section.title"
      class="mb-4 flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
      <LucideIcon
        v-if="section.icon"
        :name="section.icon"
        class="h-4 w-4" />
      <span>{{ section.title }}</span>
    </header>

    <p
      v-if="!section.items || !section.items.length"
      class="py-6 text-center text-sm text-gray-400">
      {{ section.emptyText ?? "No items" }}
    </p>

    <div
      v-else
      class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <article
        v-for="(item, i) in section.items"
        :key="i"
        class="rounded-xl border border-gray-100 p-4 dark:border-white/10">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-start gap-3">
            <div
              v-if="item.icon"
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <LucideIcon
                :name="item.icon"
                class="h-4 w-4" />
            </div>
            <div>
              <p
                v-if="item.title"
                class="font-semibold text-gray-900 dark:text-white">
                {{ item.title }}
              </p>
              <p
                v-if="item.subtitle"
                class="text-xs text-gray-500 dark:text-gray-400">
                {{ item.subtitle }}
              </p>
            </div>
          </div>
          <div
            v-if="item.actions?.length"
            class="flex shrink-0 flex-wrap gap-1.5">
            <ShowActionButton
              v-for="(a, ai) in item.actions"
              :key="ai"
              :action="a" />
          </div>
        </div>

        <div
          v-if="item.fields?.length"
          class="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
          <ShowField
            v-for="(field, fi) in item.fields"
            :key="fi"
            :field="field" />
        </div>
      </article>
    </div>
  </section>
</template>
