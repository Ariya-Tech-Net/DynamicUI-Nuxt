<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { SearchIcon, XIcon } from "lucide-vue-next";
import { useDynamicUi } from "../../context";

// An emoji picker (form type "emoji"). Submits the glyph itself ("🍎") — not a
// shortcode (":apple:") and not a codepoint ("U+1F34E") — so the value renders
// anywhere a string renders (a table cell, a tree node, a show field) with no
// decoding step and no lookup table to keep in sync.
//
// The catalogue is inlined rather than pulled from an emoji library: the full sets
// are 1–2 MB of JSON, and this field exists to pick a category icon, not to write
// prose. A search box over a few hundred well-chosen glyphs beats shipping a
// megabyte to every page that renders a form.
const props = withDefaults(
	defineProps<{
		modelValue?: string | null;
		/** Allow a short sequence rather than a single glyph. */
		multiple?: boolean;
		label?: string;
		required?: boolean;
		disabled?: boolean;
		error?: string;
		helper?: string;
	}>(),
	{ multiple: false },
);

const emit = defineEmits<{ "update:modelValue": [value: string | null] }>();

const { tr: t } = useDynamicUi();

const isOpen = ref(false);
const query = ref("");
const root = ref<HTMLElement | null>(null);

interface EmojiGroup {
	name: string;
	emojis: [string, string][]; // [glyph, search keywords]
}

const GROUPS: EmojiGroup[] = [
	{
		name: "Food",
		emojis: [
			["🍎", "apple fruit red"], ["🍌", "banana fruit"], ["🍇", "grapes fruit"],
			["🍓", "strawberry fruit"], ["🍉", "watermelon fruit"], ["🍊", "orange fruit citrus"],
			["🥑", "avocado"], ["🍅", "tomato vegetable"], ["🥕", "carrot vegetable"],
			["🥦", "broccoli vegetable"], ["🌽", "corn vegetable"], ["🥔", "potato vegetable"],
			["🍞", "bread bakery"], ["🥐", "croissant bakery pastry"], ["🥖", "baguette bread"],
			["🧀", "cheese dairy"], ["🥚", "egg"], ["🥛", "milk dairy drink"],
			["🍖", "meat"], ["🍗", "chicken poultry meat"], ["🥩", "steak meat"],
			["🥓", "bacon meat"], ["🍔", "burger fastfood"], ["🍟", "fries fastfood"],
			["🍕", "pizza fastfood"], ["🌭", "hotdog fastfood"], ["🌮", "taco"],
			["🌯", "burrito wrap"], ["🥗", "salad healthy"], ["🍝", "pasta spaghetti"],
			["🍜", "noodles ramen soup"], ["🍣", "sushi fish"], ["🍤", "shrimp seafood"],
			["🍚", "rice"], ["🍲", "stew pot food"], ["🥘", "paella pan food"],
			["🍰", "cake dessert"], ["🎂", "birthday cake dessert"], ["🍩", "donut dessert"],
			["🍪", "cookie dessert"], ["🍫", "chocolate dessert"], ["🍬", "candy sweets"],
			["🍦", "icecream dessert"], ["🍯", "honey"], ["🥜", "nuts peanut"],
		],
	},
	{
		name: "Drink",
		emojis: [
			["☕", "coffee hot drink"], ["🍵", "tea hot drink"], ["🧃", "juice box drink"],
			["🥤", "soda cup drink"], ["🧋", "bubble tea drink"], ["🍺", "beer drink"],
			["🍷", "wine drink"], ["🥂", "champagne celebrate drink"], ["🍸", "cocktail drink"],
			["💧", "water drop"], ["🧊", "ice cube"],
		],
	},
	{
		name: "Shop",
		emojis: [
			["🛒", "cart grocery shop"], ["🛍️", "bags shopping"], ["🏪", "convenience store shop"],
			["🏬", "department store shop"], ["🏦", "bank"], ["💳", "card payment"],
			["💰", "money bag"], ["💵", "cash money"], ["🧾", "receipt invoice"],
			["🎁", "gift present"], ["🏷️", "tag label price"], ["📦", "box package parcel"],
		],
	},
	{
		name: "Transport",
		emojis: [
			["🚗", "car"], ["🚕", "taxi"], ["🚙", "suv car"], ["🚚", "truck delivery"],
			["🚛", "lorry truck"], ["🏍️", "motorcycle"], ["🛵", "scooter delivery"],
			["🚲", "bicycle bike"], ["✈️", "plane flight"], ["🚀", "rocket"],
			["🚌", "bus"], ["🚑", "ambulance"], ["⛵", "boat sail"],
		],
	},
	{
		name: "Tech",
		emojis: [
			["📱", "phone mobile"], ["💻", "laptop computer"], ["🖥️", "desktop computer"],
			["⌨️", "keyboard"], ["🖨️", "printer"], ["📷", "camera photo"],
			["🎧", "headphones audio"], ["🔌", "plug power"], ["🔋", "battery"],
			["💡", "bulb idea light"], ["🕹️", "joystick game"], ["🎮", "gamepad game"],
			["📺", "tv television"], ["⌚", "watch time"],
		],
	},
	{
		name: "Health",
		emojis: [
			["💊", "pill medicine pharmacy"], ["💉", "syringe injection"], ["🩺", "stethoscope doctor"],
			["🏥", "hospital"], ["🚑", "ambulance emergency"], ["🩹", "bandage plaster"],
			["🧬", "dna science"], ["🦷", "tooth dental"], ["🧴", "lotion bottle care"],
			["🧼", "soap clean"], ["🧻", "toilet paper"], ["🪥", "toothbrush"],
		],
	},
	{
		name: "Place",
		emojis: [
			["🏠", "home house"], ["🏢", "office building"], ["🏭", "factory"],
			["🏫", "school"], ["🏨", "hotel"], ["🍽️", "restaurant dining"],
			["🌍", "globe world earth"], ["📍", "pin location"], ["🗺️", "map"],
			["🏖️", "beach"], ["⛰️", "mountain"], ["🌳", "tree nature"],
		],
	},
	{
		name: "Symbol",
		emojis: [
			["⭐", "star favourite"], ["🔥", "fire hot trending"], ["⚡", "zap flash deal"],
			["❤️", "heart love"], ["✅", "check done tick"], ["❌", "cross no"],
			["⚠️", "warning alert"], ["🔔", "bell notification"], ["📣", "megaphone announce"],
			["🎉", "party celebrate"], ["🏆", "trophy winner"], ["🎯", "target goal"],
			["🔒", "lock secure"], ["🔑", "key"], ["♻️", "recycle eco"],
			["🆕", "new"], ["🔥", "hot"], ["💎", "diamond premium"],
		],
	},
];

const results = computed(() => {
	const q = query.value.trim().toLowerCase();
	if (!q) {
		return GROUPS;
	}
	return GROUPS
		.map((g) => ({
			name: g.name,
			emojis: g.emojis.filter(([glyph, keys]) => keys.includes(q) || glyph === q),
		}))
		.filter((g) => g.emojis.length);
});

const hasResults = computed(() => results.value.some((g) => g.emojis.length));

function pick(glyph: string) {
	if (props.disabled) {
		return;
	}
	// `multiple` appends; otherwise the choice REPLACES, which is what "an icon" means.
	emit("update:modelValue", props.multiple ? `${props.modelValue ?? ""}${glyph}` : glyph);
	if (!props.multiple) {
		isOpen.value = false;
	}
}

const clear = () => emit("update:modelValue", null);

// Close on an outside click. Without this the panel stays open behind the next field
// the user tabs into and covers it.
const onDocClick = (event: MouseEvent) => {
	if (isOpen.value && root.value && !root.value.contains(event.target as Node)) {
		isOpen.value = false;
	}
};
onMounted(() => document.addEventListener("click", onDocClick));
onBeforeUnmount(() => document.removeEventListener("click", onDocClick));
</script>

<template>
  <div
    ref="root"
    class="relative">
    <label
      v-if="label"
      class="mb-1.5 block text-start text-sm font-medium text-gray-700 dark:text-gray-200">
      {{ label }}
      <span
        v-if="required"
        class="text-red-500">*</span>
    </label>

    <div class="flex items-center gap-2">
      <button
        type="button"
        class="ui-input flex h-12 w-16 items-center justify-center text-2xl leading-none disabled:cursor-not-allowed"
        :class="error ? 'ui-input--error' : ''"
        :disabled="disabled"
        @click="isOpen = !isOpen">
        <span v-if="modelValue">{{ modelValue }}</span>
        <span
          v-else
          class="text-sm text-gray-400">{{ t("ui.pick", "Pick") }}</span>
      </button>

      <button
        v-if="modelValue && !disabled"
        type="button"
        class="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition hover:bg-red-500/10 hover:text-red-500"
        :aria-label="t('ui.clear', 'Clear')"
        @click="clear">
        <XIcon class="h-4 w-4" />
      </button>
    </div>

    <!-- The panel. z-40 so it sits over the fields that follow it in the grid — the
         same reason the phone and select dropdowns need one. -->
    <div
      v-if="isOpen"
      class="absolute z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-gray-200 bg-white p-3 shadow-xl dark:border-white/10 dark:bg-gray-800">
      <div class="relative mb-2">
        <SearchIcon class="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          v-model="query"
          type="search"
          class="ui-input !py-2 ps-9 text-sm"
          :placeholder="t('ui.search', 'Search…')">
      </div>

      <div class="max-h-64 overflow-y-auto">
        <div
          v-for="group in results"
          :key="group.name"
          class="mb-2">
          <p class="mb-1 px-1 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
            {{ group.name }}
          </p>
          <div class="grid grid-cols-8 gap-1">
            <button
              v-for="[glyph, keys] in group.emojis"
              :key="`${group.name}-${glyph}-${keys}`"
              type="button"
              class="flex h-8 w-8 items-center justify-center rounded-lg text-xl transition hover:bg-primary/10"
              :title="keys"
              @click="pick(glyph)">
              {{ glyph }}
            </button>
          </div>
        </div>

        <p
          v-if="!hasResults"
          class="py-6 text-center text-sm text-gray-400">
          {{ t("ui.no_results", "No matches") }}
        </p>
      </div>
    </div>

    <p
      v-if="helper && !error"
      class="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
      {{ helper }}
    </p>
    <p
      v-if="error"
      class="mt-1.5 text-xs text-red-500">
      {{ error }}
    </p>
  </div>
</template>
