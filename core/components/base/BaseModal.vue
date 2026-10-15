<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from "vue";
import { XIcon } from "lucide-vue-next";
import { useDynamicUi } from "../../context";

const { tr } = useDynamicUi();

interface Props {
	modelValue?: boolean;
	isOpen?: boolean;
	size?: "sm" | "md" | "lg" | "xl";
	title?: string;
	closable?: boolean;
	// When false, the body does not become its own scroll container. Use this for
	// modals containing pop-out controls (e.g. vue-multiselect dropdowns) that
	// would otherwise be clipped by `overflow-y-auto`.
	scrollBody?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
	size: "xl",
	closable: true,
	scrollBody: true,
});

const emit = defineEmits<{
	"update:modelValue": [value: boolean];
	close: [];
}>();

const sizeClasses = {
	sm: "sm:max-w-sm",
	md: "sm:max-w-lg",
	lg: "sm:max-w-2xl",
	xl: "sm:max-w-4xl",
};

// `show` drives the enter/leave transitions; `close` is emitted only once the
// panel has finished animating out (see @after-leave).
const show = ref(false);
const modalRef = ref<HTMLElement | null>(null);

const requestClose = () => {
	if (!props.closable) return;
	show.value = false;
};

const onClosed = () => {
	emit("update:modelValue", false);
	emit("close");
};

// Flipping the `is-open` prop is used by callers as a "please close" trigger.
watch(
	() => props.isOpen,
	() => requestClose(),
);

onMounted(() => {
	document.body.style.overflow = "hidden";
	show.value = true;
	modalRef.value?.focus();
});

onUnmounted(() => {
	document.body.style.overflow = "";
});
</script>

<template>
  <Teleport to="body">
    <div
      ref="modalRef"
      class="fixed inset-0 z-50 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      @keyup.esc="requestClose">
      <!-- Backdrop -->
      <Transition
        enter-active-class="transition-opacity duration-300 ease-out"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-active-class="transition-opacity duration-200 ease-in"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0">
        <div
          v-show="show"
          class="fixed inset-0 bg-gray-900/60 backdrop-blur-sm"
          @click="requestClose" />
      </Transition>

      <!-- Panel -->
      <div class="flex min-h-full items-center justify-center p-4">
        <Transition
          appear
          enter-active-class="transition duration-300 ease-out"
          enter-from-class="opacity-0 scale-95 translate-y-3"
          enter-to-class="opacity-100 scale-100 translate-y-0"
          leave-active-class="transition duration-200 ease-in"
          leave-from-class="opacity-100 scale-100 translate-y-0"
          leave-to-class="opacity-0 scale-95 translate-y-3"
          @after-leave="onClosed">
          <div
            v-show="show"
            :class="[
              'relative flex max-h-[90vh] w-full flex-col rounded-2xl bg-white text-left text-gray-900 shadow-2xl ring-1 ring-black/5 dark:bg-gray-900 dark:text-white dark:ring-white/10',
              sizeClasses[size],
            ]">
            <!-- Header -->
            <div
              v-if="title"
              class="flex shrink-0 items-center justify-between gap-4 border-b border-gray-100 px-6 py-4 dark:border-white/10">
              <h3 class="text-lg font-bold text-gray-900 dark:text-white">
                {{ title }}
              </h3>
              <button
                v-if="closable"
                type="button"
                :aria-label="tr('ui.close', 'Close')"
                class="-mr-1.5 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/10 dark:hover:text-gray-200"
                @click="requestClose">
                <XIcon class="h-5 w-5" />
              </button>
            </div>

            <!-- Body -->
            <div
              class="flex-1 px-6 py-5"
              :class="scrollBody ? 'overflow-y-auto' : 'overflow-visible'">
              <slot />
            </div>

            <!-- Footer -->
            <div
              v-if="$slots.footer"
              class="shrink-0 border-t border-gray-100 bg-gray-50/60 px-6 py-4 dark:border-white/10 dark:bg-white/5">
              <slot name="footer" />
            </div>
          </div>
        </Transition>
      </div>
    </div>
  </Teleport>
</template>
