<script setup lang="ts">
interface FilterField {
  key: string
  label: string
  type: 'text' | 'select'
  placeholder?: string
  options?: { value: string; label: string }[]
}

interface Props {
  fields: FilterField[]
  modelValue: Record<string, any>
  showClearButton?: boolean
  clearButtonText?: string
}

const props = withDefaults(defineProps<Props>(), {
  showClearButton: true,
  clearButtonText: 'Clear Filters'
})

const emit = defineEmits<{
  'update:modelValue': [value: Record<string, any>]
  'clear': []
}>()

const updateFilter = (key: string, value: any) => {
  const newValue = { ...props.modelValue, [key]: value }
  emit('update:modelValue', newValue)
}

const clearFilters = () => {
  emit('clear')
}
</script>

<template>
  <div class="card mb-6">
    <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
      <div
        v-for="field in fields"
        :key="field.key"
      >
        <label class="block text-sm font-medium text-gray-700 mb-2">
          {{ field.label }}
        </label>
        <input
          v-if="field.type === 'text'"
          :value="modelValue[field.key]"
          type="text"
          :placeholder="field.placeholder"
          class="input-field"
          @input="updateFilter(field.key, ($event.target as HTMLInputElement).value)"
        >
        <select
          v-else-if="field.type === 'select'"
          :value="modelValue[field.key]"
          class="input-field"
          @change="updateFilter(field.key, ($event.target as HTMLSelectElement).value)"
        >
          <option value="">
            {{ field.placeholder || `All ${field.label}` }}
          </option>
          <option
            v-for="option in field.options"
            :key="option.value"
            :value="option.value"
          >
            {{ option.label }}
          </option>
        </select>
      </div>
      <div
        v-if="showClearButton"
        class="flex items-end"
      >
        <button
          class="btn-secondary w-full"
          @click="clearFilters"
        >
          {{ clearButtonText }}
        </button>
      </div>
    </div>
  </div>
</template>