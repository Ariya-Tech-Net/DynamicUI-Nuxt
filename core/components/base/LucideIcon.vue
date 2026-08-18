<script setup>
import {computed} from 'vue';
import * as icons from "lucide-vue-next";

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
// component accepts either and picks the renderer.
//
// Only sources the browser can safely fetch as an image qualify: absolute http(s),
// an inline `data:image/…`, or a same-origin absolute path. Anything else (a bare
// "javascript:", a protocol-relative "//host/x.png" that quietly leaves the origin)
// is NOT a URL here and falls through to the name lookup, which then renders
// nothing. The payload is JSON a client can put anything into, so the sink decides
// what it accepts rather than trusting the value.
const iconUrl = computed(() => {
	const raw = props.name;
	if (!raw || typeof raw !== "string") return null;
	if (/^https?:\/\//i.test(raw)) return raw;
	if (/^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=\s]+$/i.test(raw)) return raw;
	if (/^\/(?!\/)/.test(raw)) return raw;
	return null;
});

// Same reasoning for the name branch: a bare `icons[name]` lookup would also
// resolve INHERITED members — "constructor" returns a function, which
// <component :is> would happily try to render. Only a PascalCase OWN property of
// the module is accepted; anything else renders nothing.
const icon = computed(() => {
	const name = props.name;
	if (iconUrl.value || !name || !/^[A-Z][A-Za-z0-9]*$/.test(name)) return null;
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