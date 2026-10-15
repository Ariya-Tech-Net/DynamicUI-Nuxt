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
  /** 0-100 while a file upload is in flight. Shows a fill bar + "N%" instead of the plain spinner. */
  progress?: number | null
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'primary',
  size: 'md',
  disabled: false,
  type: 'button',
  fullWidth: false,
  title: false,
  isLoading: false,
  progress: null,
})

const showProgress = computed(() => props.isLoading && typeof props.progress === 'number')

const emit = defineEmits<{
  click: [event: MouseEvent]
}>()

// Size is a THEME modifier (`ui-btn--sm|md|lg`), not padding utilities: the themes
// differ in shape as well as colour — laravel's buttons are uppercase xs, material's
// are pills — and a utility here would out-rank every one of them.
//
// No `mx-1` any more. Every caller lays its buttons out with `gap-*`, so the margin
// only ever added a stray 4px on both sides — which is what made a row of buttons sit
// visibly off its container's edge.
//
// LITERAL maps, never `ui-btn--${size}`: the theme rules live in `@layer components`,
// which Tailwind only emits for class names its content scan finds spelled out in
// full. A built-up name compiles to a button with no padding in every theme.
const VARIANT_CLASSES = {
  primary: 'ui-btn--primary',
  secondary: 'ui-btn--secondary',
  danger: 'ui-btn--danger',
  success: 'ui-btn--success',
}
const SIZE_CLASSES = {
  sm: 'ui-btn--sm',
  md: 'ui-btn--md',
  lg: 'ui-btn--lg',
}

const buttonClasses = computed(() => [
  'ui-btn relative overflow-hidden',
  VARIANT_CLASSES[props.variant] ?? VARIANT_CLASSES.primary,
  SIZE_CLASSES[props.size] ?? SIZE_CLASSES.md,
  props.fullWidth ? 'w-full' : '',
])

/** The spinner follows the label's size rather than lucide's 24px default. */
const spinnerClass = computed(() => (props.size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'))

const handleClick = (event: MouseEvent) => {
  if (!props.disabled && !props.isLoading)
  {
    emit('click', event)
  }
}
</script>

<template>
  <button
    :class="buttonClasses"
    :disabled="disabled || isLoading"
    :type="type"
    @click="handleClick">
    <!-- Upload fill, drawn behind the label. `start-0`, not `left-0`, so it
         fills from the writing direction's start under RTL too. -->
    <span
      v-if="showProgress"
      class="ui-btn__progress"
      :style="{ width: `${progress}%` }" />

    <!-- Spinner -->
    <!-- `gap-2`, not `space-x-2`. `space-x-*` sets margin-LEFT on the children, which
         is a physical direction: under RTL the spinner and the label end up flush
         against each other. `gap` is logical and flips with the writing direction. -->
    <!-- `<span>`, not `<p>`: block content inside a <button> is invalid HTML, and the
         paragraph's line box was what made a labelled button taller than an icon-only
         one beside it. -->
    <span
      v-if="title || (isLoading && !showProgress)"
      class="relative inline-flex items-center justify-center gap-2">
      <LoaderCircle
        v-if="isLoading && !showProgress"
        class="animate-spin"
        :class="spinnerClass" />
      <span v-if="title">
        {{ showProgress ? `${title} ${progress}%` : title }}
      </span>
    </span>
    <slot />
  </button>
</template>

<style scoped>
.ui-btn__progress {
  @apply absolute inset-y-0 start-0 bg-white/20 pointer-events-none transition-[width] duration-150 ease-out;
}
</style>
