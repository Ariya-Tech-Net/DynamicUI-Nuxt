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
		type: String,
		default: '3'
	}
})

const icon = computed(() => icons[props.name]);
</script>

<template>
  <component
    :is="icon"
    class="h-5 w-5"
    :class="iconClasses"
    :stroke-width="strokeWidth" />
</template>