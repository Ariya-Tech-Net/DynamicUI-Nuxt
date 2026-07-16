<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { ChevronDownIcon, SearchIcon, XIcon } from "lucide-vue-next";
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
		name: "Smileys",
		emojis: [
			["😀", "grin happy smile"], ["😃", "smile happy"], ["😄", "laugh happy"],
			["😁", "beam grin"], ["😆", "laugh haha"], ["😅", "sweat laugh nervous"],
			["🤣", "rofl laughing"], ["😂", "joy tears laugh"], ["🙂", "slight smile"],
			["🙃", "upside down silly"], ["😉", "wink"], ["😊", "blush happy"],
			["😇", "angel innocent halo"], ["🥰", "love hearts adore"], ["😍", "heart eyes love"],
			["🤩", "star struck wow"], ["😘", "kiss"], ["😗", "kissing"],
			["😋", "yum tasty"], ["😛", "tongue"], ["🤪", "zany silly"],
			["🤨", "raised eyebrow suspicious"], ["🧐", "monocle inspect"], ["🤓", "nerd geek"],
			["😎", "cool sunglasses"], ["🥳", "party celebrate"], ["😏", "smirk"],
			["😒", "unamused meh"], ["😞", "sad disappointed"], ["😔", "pensive sad"],
			["😟", "worried"], ["😕", "confused"], ["🙁", "frown slight"],
			["😣", "persevere"], ["😖", "confounded"], ["😫", "tired"],
			["😩", "weary"], ["🥺", "pleading puppy eyes"], ["😢", "cry sad tear"],
			["😭", "sob crying"], ["😤", "huff triumph"], ["😠", "angry"],
			["😡", "rage mad furious"], ["🤬", "swearing curse"], ["🤯", "mind blown"],
			["😳", "flushed shocked"], ["🥵", "hot heat"], ["🥶", "cold freezing"],
			["😱", "scream fear"], ["😨", "fearful scared"], ["😰", "anxious sweat"],
			["😥", "sad relieved"], ["😓", "downcast sweat"], ["🤗", "hug"],
			["🤔", "thinking hmm"], ["🤭", "hand over mouth giggle"], ["🤫", "shush quiet"],
			["🤥", "lying liar"], ["😶", "no mouth speechless"], ["😐", "neutral"],
			["😑", "expressionless"], ["😬", "grimace awkward"], ["🙄", "eye roll"],
			["😯", "hushed"], ["😴", "sleep zzz"], ["🤤", "drool"],
			["😪", "sleepy"], ["😷", "mask sick"], ["🤒", "sick thermometer"],
			["🤕", "hurt injured"], ["🤢", "nauseous sick"], ["🤮", "vomit"],
			["🥴", "woozy dizzy"], ["😵", "dizzy knocked out"], ["🤠", "cowboy"],
			["🥸", "disguise"], ["😈", "devil mischief"], ["👻", "ghost boo"],
			["💀", "skull dead"], ["👽", "alien"], ["🤖", "robot bot"],
			["💩", "poop"], ["🤡", "clown"], ["👀", "eyes look"],
		],
	},
	{
		name: "Gestures & People",
		emojis: [
			["👍", "thumbs up like approve"], ["👎", "thumbs down dislike"], ["👌", "ok perfect"],
			["✌️", "peace victory"], ["🤞", "fingers crossed luck"], ["🤟", "love you"],
			["🤘", "rock horns"], ["🤙", "call me shaka"], ["👈", "point left"],
			["👉", "point right"], ["👆", "point up"], ["👇", "point down"],
			["☝️", "index up"], ["✋", "raise hand stop"], ["🤚", "back hand"],
			["🖐️", "hand fingers"], ["🖖", "vulcan spock"], ["👋", "wave hello hi bye"],
			["🤝", "handshake deal"], ["🙏", "pray thanks please"], ["✍️", "writing"],
			["💪", "muscle strong"], ["🫶", "heart hands"], ["👏", "clap applause"],
			["🙌", "raise hands celebrate"], ["👐", "open hands"], ["🤲", "palms up"],
			["🫡", "salute"], ["🤌", "pinched fingers"], ["👶", "baby"],
			["🧒", "child"], ["👦", "boy"], ["👧", "girl"],
			["🧑", "person adult"], ["👨", "man"], ["👩", "woman"],
			["🧓", "old person"], ["👴", "old man grandpa"], ["👵", "old woman grandma"],
			["👮", "police officer"], ["🕵️", "detective spy"], ["👷", "worker builder"],
			["👨‍🍳", "chef cook"], ["👨‍⚕️", "doctor"], ["👨‍🏫", "teacher"],
			["👨‍💻", "developer programmer"], ["🧑‍🌾", "farmer"], ["🤵", "tuxedo groom"],
			["👰", "bride"], ["🦸", "superhero"], ["🎅", "santa"],
		],
	},
	{
		name: "Animals & Nature",
		emojis: [
			["🐶", "dog puppy"], ["🐱", "cat kitten"], ["🐭", "mouse"],
			["🐹", "hamster"], ["🐰", "rabbit bunny"], ["🦊", "fox"],
			["🐻", "bear"], ["🐼", "panda"], ["🐨", "koala"],
			["🐯", "tiger"], ["🦁", "lion"], ["🐮", "cow"],
			["🐷", "pig"], ["🐸", "frog"], ["🐵", "monkey"],
			["🐔", "chicken"], ["🐧", "penguin"], ["🐦", "bird"],
			["🐤", "chick"], ["🦆", "duck"], ["🦅", "eagle"],
			["🦉", "owl"], ["🐺", "wolf"], ["🐗", "boar"],
			["🐴", "horse"], ["🦄", "unicorn"], ["🐝", "bee"],
			["🐛", "bug caterpillar"], ["🦋", "butterfly"], ["🐌", "snail"],
			["🐞", "ladybug"], ["🐜", "ant"], ["🕷️", "spider"],
			["🐢", "turtle"], ["🐍", "snake"], ["🦎", "lizard"],
			["🐙", "octopus"], ["🦑", "squid"], ["🦐", "shrimp"],
			["🦀", "crab"], ["🐠", "fish tropical"], ["🐟", "fish"],
			["🐬", "dolphin"], ["🐳", "whale"], ["🦈", "shark"],
			["🐊", "crocodile"], ["🐘", "elephant"], ["🦒", "giraffe"],
			["🐪", "camel"], ["🐑", "sheep"], ["🐐", "goat"],
			["🌸", "blossom flower"], ["🌷", "tulip flower"], ["🌹", "rose flower"],
			["🌻", "sunflower"], ["🌼", "daisy flower"], ["🌵", "cactus"],
			["🌲", "evergreen tree"], ["🌳", "tree"], ["🌴", "palm tree"],
			["🍀", "clover luck"], ["🍁", "maple leaf autumn"], ["🍄", "mushroom"],
			["🌊", "wave ocean sea"], ["🔥", "fire flame"], ["❄️", "snowflake cold"],
			["☀️", "sun sunny"], ["🌙", "moon night"], ["⭐", "star"],
			["🌈", "rainbow"], ["☁️", "cloud"], ["⛅", "partly cloudy"],
			["🌧️", "rain"], ["⛈️", "storm thunder"], ["🌍", "earth globe world"],
		],
	},
	{
		name: "Food & Drink",
		emojis: [
			["🍎", "apple fruit red"], ["🍏", "green apple fruit"], ["🍐", "pear fruit"],
			["🍊", "orange fruit citrus"], ["🍋", "lemon citrus"], ["🍌", "banana fruit"],
			["🍉", "watermelon fruit"], ["🍇", "grapes fruit"], ["🍓", "strawberry fruit"],
			["🫐", "blueberries fruit"], ["🍈", "melon fruit"], ["🍒", "cherries fruit"],
			["🍑", "peach fruit"], ["🥭", "mango fruit"], ["🍍", "pineapple fruit"],
			["🥥", "coconut"], ["🥝", "kiwi fruit"], ["🍅", "tomato vegetable"],
			["🍆", "eggplant aubergine"], ["🥑", "avocado"], ["🥦", "broccoli vegetable"],
			["🥬", "leafy greens lettuce"], ["🥒", "cucumber"], ["🌶️", "pepper chili spicy"],
			["🌽", "corn"], ["🥕", "carrot"], ["🧄", "garlic"],
			["🧅", "onion"], ["🥔", "potato"], ["🍠", "sweet potato"],
			["🥐", "croissant pastry"], ["🥖", "baguette bread"], ["🍞", "bread bakery"],
			["🥨", "pretzel"], ["🧀", "cheese dairy"], ["🥚", "egg"],
			["🍳", "cooking fried egg"], ["🥞", "pancakes"], ["🧇", "waffle"],
			["🥓", "bacon"], ["🍗", "chicken poultry meat"], ["🍖", "meat bone"],
			["🥩", "steak meat"], ["🌭", "hotdog"], ["🍔", "burger"],
			["🍟", "fries"], ["🍕", "pizza"], ["🥪", "sandwich"],
			["🌮", "taco"], ["🌯", "burrito wrap"], ["🥙", "falafel pita"],
			["🥗", "salad healthy"], ["🍝", "pasta spaghetti"], ["🍜", "noodles ramen soup"],
			["🍲", "stew hotpot"], ["🍣", "sushi"], ["🍤", "shrimp fried"],
			["🍱", "bento box"], ["🍚", "rice"], ["🍛", "curry"],
			["🥘", "paella pan"], ["🍢", "oden skewer"], ["🍡", "dango sweet"],
			["🍦", "icecream soft"], ["🍨", "ice cream"], ["🍧", "shaved ice"],
			["🍰", "cake slice dessert"], ["🎂", "birthday cake"], ["🧁", "cupcake"],
			["🥧", "pie"], ["🍮", "custard pudding"], ["🍩", "donut"],
			["🍪", "cookie"], ["🍫", "chocolate"], ["🍬", "candy sweets"],
			["🍭", "lollipop"], ["🍯", "honey"], ["🥜", "peanuts nuts"],
			["☕", "coffee hot drink"], ["🍵", "tea hot drink"], ["🧃", "juice box"],
			["🥤", "soda cup drink"], ["🧋", "bubble tea"], ["🍺", "beer"],
			["🍻", "beers cheers"], ["🍷", "wine"], ["🥂", "champagne toast"],
			["🍸", "cocktail"], ["🥃", "whisky"], ["🍾", "champagne bottle"],
			["💧", "water drop"], ["🧊", "ice cube"], ["🥛", "milk"],
		],
	},
	{
		name: "Activity & Travel",
		emojis: [
			["⚽", "football soccer"], ["🏀", "basketball"], ["🏈", "american football"],
			["⚾", "baseball"], ["🎾", "tennis"], ["🏐", "volleyball"],
			["🏉", "rugby"], ["🎱", "billiards pool"], ["🏓", "ping pong"],
			["🏸", "badminton"], ["🥅", "goal net"], ["⛳", "golf"],
			["🏒", "hockey"], ["🥊", "boxing"], ["🥋", "martial arts"],
			["🎿", "ski"], ["⛸️", "skating"], ["🛹", "skateboard"],
			["🏆", "trophy winner"], ["🥇", "gold medal first"], ["🥈", "silver medal second"],
			["🥉", "bronze medal third"], ["🎖️", "medal military"], ["🏅", "sports medal"],
			["🎯", "target dart goal"], ["🎲", "dice game"], ["🎮", "gamepad game"],
			["🕹️", "joystick arcade"], ["🎰", "slot machine"], ["🎳", "bowling"],
			["🎨", "art paint"], ["🎭", "theatre drama"], ["🎬", "movie clapper film"],
			["🎤", "microphone sing"], ["🎧", "headphones music"], ["🎸", "guitar"],
			["🎹", "piano keyboard"], ["🥁", "drums"], ["🎺", "trumpet"],
			["🎻", "violin"], ["🎷", "saxophone"], ["🚗", "car"],
			["🚕", "taxi"], ["🚙", "suv car"], ["🚌", "bus"],
			["🚎", "trolleybus"], ["🏎️", "race car"], ["🚓", "police car"],
			["🚑", "ambulance"], ["🚒", "fire engine"], ["🚚", "truck delivery"],
			["🚛", "lorry truck"], ["🚜", "tractor"], ["🏍️", "motorcycle"],
			["🛵", "scooter delivery"], ["🚲", "bicycle bike"], ["🛴", "kick scooter"],
			["✈️", "plane flight"], ["🚀", "rocket"], ["🚁", "helicopter"],
			["⛵", "sailboat"], ["🚤", "speedboat"], ["🚢", "ship"],
			["🚂", "train steam"], ["🚆", "train"], ["🚇", "metro subway"],
			["🗽", "statue liberty"], ["🗼", "tower tokyo"], ["🏰", "castle"],
			["⛲", "fountain"], ["🎡", "ferris wheel"], ["🎢", "roller coaster"],
			["🎪", "circus tent"], ["🏖️", "beach"], ["⛰️", "mountain"],
			["🏕️", "camping"], ["🏝️", "island"], ["🗺️", "map"],
		],
	},
	{
		name: "Shop & Money",
		emojis: [
			["🛒", "cart grocery shop"], ["🛍️", "bags shopping"], ["🏪", "convenience store shop"],
			["🏬", "department store shop"], ["🏦", "bank"], ["🏧", "atm"],
			["💳", "card payment"], ["💰", "money bag"], ["💵", "cash dollar money"],
			["💴", "yen money"], ["💶", "euro money"], ["💷", "pound money"],
			["🪙", "coin"], ["💸", "money wings spend"], ["🧾", "receipt invoice"],
			["🎁", "gift present"], ["🏷️", "tag label price"], ["📦", "box package parcel"],
			["🛎️", "bell service"], ["🧺", "basket"], ["💎", "diamond premium gem"],
		],
	},
	{
		name: "Tech & Objects",
		emojis: [
			["📱", "phone mobile"], ["💻", "laptop computer"], ["🖥️", "desktop computer"],
			["⌨️", "keyboard"], ["🖱️", "mouse computer"], ["🖨️", "printer"],
			["💾", "floppy save disk"], ["💿", "disc cd"], ["📷", "camera photo"],
			["📹", "video camera"], ["🎥", "movie camera film"], ["📞", "telephone call"],
			["☎️", "phone landline"], ["📟", "pager"], ["📠", "fax"],
			["📺", "tv television"], ["📻", "radio"], ["🎙️", "microphone studio"],
			["⏰", "alarm clock"], ["⌚", "watch time"], ["🔋", "battery"],
			["🔌", "plug power"], ["💡", "bulb idea light"], ["🔦", "flashlight torch"],
			["🕯️", "candle"], ["🧯", "extinguisher fire"], ["🛢️", "oil drum"],
			["🔧", "wrench tool fix"], ["🔨", "hammer"], ["🛠️", "tools"],
			["⚙️", "gear settings cog"], ["🧰", "toolbox"], ["🧲", "magnet"],
			["🔬", "microscope science"], ["🔭", "telescope"], ["📡", "satellite antenna"],
			["💉", "syringe injection"], ["💊", "pill medicine pharmacy"], ["🩺", "stethoscope doctor"],
			["🩹", "bandage plaster"], ["🚪", "door"], ["🪟", "window"],
			["🛏️", "bed"], ["🚽", "toilet"], ["🚿", "shower"],
			["🛁", "bath tub"], ["🧴", "lotion bottle"], ["🧼", "soap"],
			["🧻", "toilet paper roll"], ["🪥", "toothbrush"], ["🧹", "broom clean"],
			["🔑", "key"], ["🗝️", "old key"], ["🔒", "lock secure"],
			["🔓", "unlock open"], ["📌", "pin"], ["📎", "paperclip"],
			["✂️", "scissors cut"], ["📏", "ruler"], ["📐", "triangle ruler"],
			["🖊️", "pen"], ["✏️", "pencil"], ["📝", "memo note write"],
			["📅", "calendar date"], ["📆", "calendar"], ["📊", "bar chart"],
			["📈", "chart up growth"], ["📉", "chart down loss"], ["📋", "clipboard"],
			["📁", "folder"], ["📂", "open folder"], ["🗂️", "dividers files"],
			["📚", "books"], ["📖", "book open read"], ["🔖", "bookmark"],
			["✉️", "envelope mail"], ["📧", "email"], ["📨", "incoming mail"],
			["📮", "postbox"], ["📢", "loudspeaker announce"], ["📣", "megaphone"],
		],
	},
	{
		name: "Places & Buildings",
		emojis: [
			["🏠", "home house"], ["🏡", "house garden"], ["🏢", "office building"],
			["🏣", "post office"], ["🏥", "hospital"], ["🏦", "bank"],
			["🏨", "hotel"], ["🏪", "convenience store"], ["🏫", "school"],
			["🏛️", "classical building museum"], ["🏭", "factory"], ["⛪", "church"],
			["🕌", "mosque"], ["🛕", "temple hindu"], ["🕍", "synagogue"],
			["🏟️", "stadium"], ["🍽️", "restaurant dining fork knife"], ["📍", "pin location"],
			["🗺️", "map"], ["🧭", "compass"], ["🌆", "cityscape dusk"],
			["🌃", "night city"], ["🌉", "bridge"], ["🏙️", "city skyline"],
		],
	},
	{
		name: "Symbols",
		emojis: [
			["❤️", "heart love red"], ["🧡", "orange heart"], ["💛", "yellow heart"],
			["💚", "green heart"], ["💙", "blue heart"], ["💜", "purple heart"],
			["🖤", "black heart"], ["🤍", "white heart"], ["💔", "broken heart"],
			["❣️", "heart exclamation"], ["💕", "two hearts"], ["💖", "sparkling heart"],
			["💯", "hundred perfect"], ["✅", "check done tick green"], ["☑️", "checkbox"],
			["✔️", "check mark"], ["❌", "cross no wrong"], ["❎", "cross mark button"],
			["➕", "plus add"], ["➖", "minus subtract"], ["➗", "divide"],
			["✖️", "multiply times"], ["❓", "question"], ["❗", "exclamation"],
			["⚠️", "warning alert caution"], ["🚫", "no forbidden prohibited"], ["⛔", "no entry"],
			["🔞", "18 age restricted"], ["♻️", "recycle eco"], ["✳️", "asterisk"],
			["🌟", "glowing star"], ["⭐", "star favourite"], ["✨", "sparkles shine"],
			["⚡", "zap flash deal lightning"], ["🔥", "fire hot trending"], ["💥", "boom collision"],
			["🎉", "party popper celebrate"], ["🎊", "confetti"], ["🎈", "balloon"],
			["🔔", "bell notification"], ["🔕", "mute bell off"], ["📣", "megaphone announce"],
			["🏆", "trophy winner"], ["🎯", "target goal"], ["🚩", "flag red"],
			["🏁", "checkered flag finish"], ["🔒", "lock secure"], ["🔑", "key"],
			["💎", "diamond premium"], ["♾️", "infinity"], ["🆕", "new badge"],
			["🆓", "free"], ["🆗", "ok button"], ["🆙", "up level"],
			["🔝", "top"], ["🔙", "back"], ["🔜", "soon"],
			["➡️", "arrow right"], ["⬅️", "arrow left"], ["⬆️", "arrow up"],
			["⬇️", "arrow down"], ["🔄", "refresh sync cycle"], ["▶️", "play"],
			["⏸️", "pause"], ["⏹️", "stop"], ["🔀", "shuffle"],
			["#️⃣", "hash number"], ["🔟", "ten"], ["🔢", "numbers"],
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

    <!-- Full-width trigger, so it lines up with every other input in the form grid.
         The chosen emoji sits at the start; the clear button and chevron at the end. -->
    <button
      type="button"
      class="ui-input flex w-full items-center gap-2 text-start disabled:cursor-not-allowed"
      :class="error ? 'ui-input--error' : ''"
      :disabled="disabled"
      @click="isOpen = !isOpen">
      <span
        v-if="modelValue"
        class="text-2xl leading-none">{{ modelValue }}</span>
      <span
        v-else
        class="text-sm text-gray-400">{{ t("ui.pick_emoji", "Pick an emoji") }}</span>

      <span class="ms-auto flex items-center gap-1">
        <span
          v-if="modelValue && !disabled"
          class="flex h-6 w-6 items-center justify-center rounded-full text-gray-400 transition hover:bg-red-500/10 hover:text-red-500"
          :aria-label="t('ui.clear', 'Clear')"
          @click.stop="clear">
          <XIcon class="h-4 w-4" />
        </span>
        <ChevronDownIcon
          class="h-4 w-4 shrink-0 text-gray-400 transition-transform"
          :class="isOpen ? 'rotate-180' : ''" />
      </span>
    </button>

    <!-- The panel spans the field's full width. z-40 so it sits over the fields that
         follow it in the grid — the same reason the phone and select dropdowns need one. -->
    <div
      v-if="isOpen"
      class="absolute z-40 mt-2 w-full max-w-[calc(100vw-2rem)] rounded-2xl border border-gray-200 bg-white p-3 shadow-xl dark:border-white/10 dark:bg-gray-800">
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
