<script setup lang="ts">
import { onMounted } from 'vue'
import BaseButton from './BaseButton.vue'
import type {AvailableLanguage} from '../../types/AvailableLanguage'
import { useDynamicUi } from '../../context'

const props = withDefaults(defineProps<{
	modelValue: AvailableLanguage,
	languages?: AvailableLanguage[],
}>(), {
	languages: () => [],
})
defineEmits(['update:modelValue'])
const { loadLocaleMessages } = useDynamicUi()

onMounted(async () => {
	props.languages.map(async lang => {
		await loadLocaleMessages(lang.short_code)
	})
})
</script>

<template>
  <div class="flex">
    <BaseButton v-for="lang in languages"
                :key="lang.short_code"
                class="w-full"
                :variant="lang.short_code == modelValue.short_code ?'primary' :'secondary'"
                :title="lang.native_name"
                @click="$emit('update:modelValue', lang)" />
  </div>
</template>

<style scoped>

</style>