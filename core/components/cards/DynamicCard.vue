<script setup lang="ts">
import { computed } from "vue";
import DynamicCell from "../base/DynamicCell.vue";
import type { CardSlots } from "../../types/SearchableTable";
import { badgeStyle, buildRowLink, linkTemplate } from "../../utils/columnCell";
import { useDynamicUi } from "../../context";

// One card: the same row a table would render, re-slotted (NUXT_INTEGRATION.md §3.4).
// Every value still goes through DynamicCell, so a badge/link/boolean looks the same
// on a card as it does in a row.
const props = defineProps<{
	entity: Record<string, any>;
	cardSlots: CardSlots;
}>();

const emits = defineEmits(["dynamicEmit"]);

const { navigate } = useDynamicUi();

// The image slot is a raw src, not a rendered cell — a card's image is the card's
// hero, not a 32px avatar in a line of text.
const imageSrc = () => {
	const column = props.cardSlots.image;
	if (!column) {
		return null;
	}
	return props.entity[column.image_key] ?? props.entity[column.display_key] ?? null;
};

// The title without its avatar when the card already shows a picture: the table's
// 32px thumbnail beside the name only repeated the hero image and took width from
// the name.
const titleColumn = computed(() => {
	const column = props.cardSlots.title;
	return column && props.cardSlots.image && imageSrc() ? { ...column, image_key: '' } : column;
});

// The whole card is clickable when its title column carries a link template.
const cardHref = () => {
	const column = props.cardSlots.title;
	const template = column ? linkTemplate(column) : null;
	return template ? buildRowLink(template, props.entity) : null;
};

const onCardClick = (event: MouseEvent) => {
	const url = cardHref();
	if (!url) {
		return;
	}
	// Never hijack a click that landed on a real control inside the card.
	if ((event.target as HTMLElement).closest("a,button,[data-card-action]")) {
		return;
	}
	if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey) {
		return;
	}
	navigate(url);
};
</script>

<template>
  <article
    class="card flex flex-col gap-3 transition hover:shadow-md"
    :class="cardHref() ? 'cursor-pointer' : ''"
    @click="onCardClick">
    <img
      v-if="imageSrc()"
      :src="imageSrc()"
      alt=""
      class="h-40 w-full rounded-xl object-cover">

    <header class="flex items-start justify-between gap-2">
      <div class="min-w-0 flex-1">
        <!-- Two lines, not `truncate`: product names run long ("Canva Pro — 1 Month")
             and one line cut off the part that tells the cards apart. -->
        <h3
          v-if="cardSlots.title"
          class="line-clamp-2 break-words font-semibold text-gray-900 dark:text-white">
          <DynamicCell
            :entity="entity"
            :column="titleColumn"
            @dynamic-emit="emits('dynamicEmit', $event)" />
        </h3>
        <div
          v-if="cardSlots.subtitle"
          class="mt-0.5 truncate text-sm text-gray-500 dark:text-gray-400">
          <DynamicCell
            :entity="entity"
            :column="cardSlots.subtitle"
            @dynamic-emit="emits('dynamicEmit', $event)" />
        </div>
      </div>

      <!-- The badge is lifted out of DynamicCell so it can sit in the corner. -->
      <span
        v-if="cardSlots.badge"
        class="ui-badge shrink-0 px-2.5 py-0.5 text-xs"
        :style="badgeStyle(cardSlots.badge, entity[cardSlots.badge.display_key])">
        {{ entity[cardSlots.badge.display_key] }}
      </span>
    </header>

    <dl
      v-if="cardSlots.body.length"
      class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
      <div
        v-for="column in cardSlots.body"
        :key="column.search_key"
        class="min-w-0">
        <dt class="truncate text-xs text-gray-500 dark:text-gray-400">
          {{ column.display_name }}
        </dt>
        <dd class="mt-0.5 text-gray-900 dark:text-gray-100">
          <DynamicCell
            :entity="entity"
            :column="column"
            @dynamic-emit="emits('dynamicEmit', $event)" />
        </dd>
      </div>
    </dl>

    <footer
      v-if="cardSlots.footer.length || cardSlots.actions"
      class="mt-auto flex items-center justify-between gap-2 border-t border-gray-100 pt-3 dark:border-white/10">
      <div class="flex min-w-0 flex-wrap items-center gap-3 text-sm text-gray-500 dark:text-gray-400">
        <DynamicCell
          v-for="column in cardSlots.footer"
          :key="column.search_key"
          :entity="entity"
          :column="column"
          @dynamic-emit="emits('dynamicEmit', $event)" />
      </div>
      <div
        v-if="cardSlots.actions"
        data-card-action
        class="shrink-0">
        <DynamicCell
          :entity="entity"
          :column="cardSlots.actions"
          @dynamic-emit="emits('dynamicEmit', $event)" />
      </div>
    </footer>
  </article>
</template>
