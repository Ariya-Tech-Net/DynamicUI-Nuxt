<script setup>
import {computed} from 'vue';
import * as icons from "lucide-vue-next";
import { iconImageSrc, iconLucideName } from "../../utils/iconSource";

const props = defineProps({
	name: {
		type: String,
		required: true
	},

	strokeWidth: {
		type: Number,
		default: 0
	},
	iconClasses: {
		type: String,
		default: 'text-primary'
	},
	size: {
		type: [Number, String],
		default: 20
	}
})

// An `icon` in the schema is usually a Lucide NAME ("User"), but a show page may
// send an image URL instead — an uploaded category icon, a brand logo — so this
// component accepts either and picks the renderer. Which is which is decided by
// utils/iconSource, the single implementation of the §6.0 rule, so a caller that
// needs to know the branch in advance (a header sizing its avatar slot) can ask
// the same helpers instead of re-deriving them.
const iconUrl = computed(() => iconImageSrc(props.name));

// A bare `icons[name]` lookup would also resolve INHERITED members — "constructor"
// returns a function, which <component :is> would happily try to render. The name
// is validated first, then only a PascalCase OWN property of the module is
// accepted; anything else renders nothing.
const icon = computed(() => {
	const name = iconLucideName(props.name);
	if (!name) return null;
	return Object.prototype.hasOwnProperty.call(icons, name) ? icons[name] : null;
});
</script>

<template>
  <!-- Root-level v-if/v-else-if still counts as ONE root, so the caller's
       `class="h-4 w-4"` keeps falling through to whichever branch renders. -->
  <img
    v-if="iconUrl"
    :src="iconUrl"
    alt=""
    loading="lazy"
    :width="Number(size)"
    :height="Number(size)"
    class="inline-block object-contain" />
  <component
    :is="icon"
    v-else-if="icon"
    :size="Number(size)"
    :class="iconClasses"
    :stroke-width="strokeWidth" />
</template>