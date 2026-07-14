<script setup lang="ts">
import { computed } from 'vue';
import {LoaderCircle} from 'lucide-vue-next';

interface Props {
  variant?: 'primary' | 'secondary' | 'danger' | 'success'
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
  type?: 'button' | 'submit' | 'reset'
  fullWidth?: boolean
  title?: string | boolean
  isLoading?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'primary',
  size: 'md',
  disabled: false,
  type: 'button',
  fullWidth: false,
  title: false,
  isLoading: false,
})

const emit = defineEmits<{
  click: [event: MouseEvent]
}>()

const buttonClasses = computed(() => {
  const baseClasses = 'ui-btn mx-1'

  const variantClasses = {
    primary: 'ui-btn--primary',
    secondary: 'ui-btn--secondary',
    danger: 'ui-btn--danger',
    success: 'ui-btn--success'
  }

  const sizeClasses = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-sm',
    lg: 'px-6 py-3 text-base'
  }

  const widthClass = props.fullWidth ? 'w-full' : ''

  return `${baseClasses} ${variantClasses[props.variant]} ${sizeClasses[props.size]} ${widthClass}`
})

const handleClick = (event: MouseEvent) => {
  if (!props.disabled && !props.isLoading)
  {
    emit('click', event)
  }
}
</script>

<template>
  <button
    class="flex"
    :class="buttonClasses"
    :disabled="disabled || isLoading"
    :type="type"
    @click="handleClick">
    <!-- Spinner -->
    <!-- `gap-2`, not `space-x-2`. `space-x-*` sets margin-LEFT on the children, which
         is a physical direction: under RTL the spinner and the label end up flush
         against each other. `gap` is logical and flips with the writing direction. -->
    <div class="flex items-center justify-center gap-2">
      <LoaderCircle
        v-if="isLoading"
        class="animate-spin" />
      <p v-if="title">
        {{ title }}
      </p>
    </div>
    <slot />
  </button>
</template>
