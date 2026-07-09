<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info'
  size?: 'sm' | 'md' | 'lg'
  title?: string
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'primary',
  size: 'md',
  title: ''
})

const badgeClasses = computed(() => {
  const baseClasses = 'ui-badge'

  const variantClasses = {
    primary: 'ui-badge--primary',
    secondary: 'ui-badge--secondary',
    success: 'ui-badge--success',
    warning: 'ui-badge--warning',
    danger: 'ui-badge--danger',
    info: 'ui-badge--info'
  }

  const sizeClasses = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-2.5 py-0.5 text-xs',
    lg: 'px-3 py-1 text-sm'
  }

  return `${baseClasses} ${variantClasses[props.variant]} ${sizeClasses[props.size]}`
})
</script>

<template>
  <span :class="badgeClasses">
    {{ title }}
    <slot />
  </span>
</template>
