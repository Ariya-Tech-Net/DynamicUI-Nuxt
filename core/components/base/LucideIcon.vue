<script setup>
import { computed, onMounted, shallowRef, watch } from 'vue';
import { iconImageSrc, iconLucideName } from "../../utils/iconSource";
import { eagerIcon } from "../../utils/eagerIcons";
import { loadIconModule, loadedIcon } from "../../utils/lazyIcons";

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

// The name is validated first (a PascalCase Lucide name), then looked up as an OWN
// property only — a bare `icons[name]` would also resolve inherited members, and
// "constructor" hands <component :is> a function.
const lucideName = computed(() => iconLucideName(props.name));

// 50 common icons ship in the bundle and render at once (utils/eagerIcons); any other
// name comes from the lazily loaded full set (utils/lazyIcons). Before 1.20.0 this file
// did `import * as icons`, which put all ~3,400 icons in every host's main bundle.
const eager = computed(() => eagerIcon(lucideName.value));

// A lazy icon is resolved ON THE CLIENT only, after mount. The server renders the
// placeholder and so does the client's first render, so hydration always matches; a
// server that resolved it from its own (warm) module cache would not.
const lazy = shallowRef(null);
const pending = shallowRef(false);
const mounted = shallowRef(false);

const resolveLazy = async () => {
	const name = lucideName.value;
	if (!mounted.value || !name || eager.value) {
		lazy.value = null;
		pending.value = false;
		return;
	}
	const ready = loadedIcon(name);
	if (ready !== undefined) {
		lazy.value = ready;
		pending.value = false;
		return;
	}
	pending.value = true;
	const mod = await loadIconModule().catch(() => null);
	// The name may have changed while the chunk was in flight.
	if (name !== lucideName.value) return;
	lazy.value = mod && Object.prototype.hasOwnProperty.call(mod, name) ? mod[name] : null;
	pending.value = false;
};

onMounted(() => {
	mounted.value = true;
	resolveLazy();
});
watch(lucideName, resolveLazy);

// Until mounted, a lazy name is "pending" too, so server and first client render agree.
const showPlaceholder = computed(() => !eager.value && !lazy.value && !!lucideName.value && (pending.value || !mounted.value));
const icon = computed(() => eager.value ?? lazy.value);
</script>

<template>
  <!-- Root-level v-if/v-else-if still counts as ONE root, so the caller's
       `class="h-4 w-4"` keeps falling through to whichever branch renders.
       The last branch is a lazy icon on its way: an empty box of the icon's size,
       so nothing shifts when it arrives. NO comment between the branches: Vue
       attaches it to the next branch, and on the SERVER a branch with two children
       gets no fallthrough attrs — the placeholder lost the caller's class and every
       lazy icon was a hydration mismatch. -->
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
  <span
    v-else-if="showPlaceholder"
    aria-hidden="true"
    class="inline-block shrink-0"
    :style="{ width: `${Number(size)}px`, height: `${Number(size)}px` }" />
</template>