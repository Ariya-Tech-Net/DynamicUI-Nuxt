<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from "vue";
import {
	ZoomInIcon, ZoomOutIcon, RotateCwIcon, DownloadIcon, XIcon, Maximize2Icon,
} from "lucide-vue-next";
import { useDynamicUi } from "../../context";

// A controlled full-screen image viewer — zoom (buttons/wheel/keys), rotate,
// drag-to-pan and download. Extracted from BaseImageInput so read-only surfaces
// (show pages) get the exact same "click the image to view it" experience the
// edit form already has.
const props = withDefaults(
	defineProps<{
		open: boolean;
		src: string;
		name?: string;
	}>(),
	{ name: "" },
);

const emit = defineEmits<{ (e: "close"): void }>();

const { tr: t } = useDynamicUi();

const scale = ref(1);
const rotation = ref(0);
const tx = ref(0);
const ty = ref(0);
const MIN = 0.25, MAX = 5, STEP = 0.25;

const zoomIn = () => { scale.value = Math.min(MAX, +(scale.value + STEP).toFixed(2)); };
const zoomOut = () => { scale.value = Math.max(MIN, +(scale.value - STEP).toFixed(2)); };
const resetView = () => { scale.value = 1; rotation.value = 0; tx.value = 0; ty.value = 0; };
const rotate = () => { rotation.value = (rotation.value + 90) % 360; };

const close = () => emit("close");

function onWheel(e: WheelEvent) {
	e.preventDefault();
	if (e.deltaY < 0) zoomIn();
	else zoomOut();
}

// Drag-to-pan once zoomed in.
let dragging = false, sx = 0, sy = 0;
function onPointerDown(e: PointerEvent) {
	if (scale.value <= 1) return;
	dragging = true;
	sx = e.clientX - tx.value;
	sy = e.clientY - ty.value;
	(e.target as HTMLElement).setPointerCapture?.(e.pointerId);
}
function onPointerMove(e: PointerEvent) {
	if (!dragging) return;
	tx.value = e.clientX - sx;
	ty.value = e.clientY - sy;
}
function onPointerUp() { dragging = false; }

function onKey(e: KeyboardEvent) {
	if (!props.open) return;
	if (e.key === "Escape") close();
	else if (e.key === "+" || e.key === "=") zoomIn();
	else if (e.key === "-" || e.key === "_") zoomOut();
}

watch(
	() => props.open,
	(open) => {
		if (open) resetView();
		if (typeof document === "undefined") return;
		document.body.style.overflow = open ? "hidden" : "";
		if (open) document.addEventListener("keydown", onKey);
		else document.removeEventListener("keydown", onKey);
	},
);
onBeforeUnmount(() => {
	if (typeof document === "undefined") return;
	document.removeEventListener("keydown", onKey);
	document.body.style.overflow = "";
});

const stageTransform = computed(
	() => `translate(${tx.value}px, ${ty.value}px) scale(${scale.value}) rotate(${rotation.value}deg)`,
);
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-[200] flex flex-col bg-black/90 backdrop-blur-sm"
      @click.self="close">
      <!-- toolbar -->
      <div class="flex items-center justify-between gap-3 p-3 text-white">
        <span
          class="min-w-0 truncate text-sm text-white/80"
          :title="name">{{ name }}</span>
        <div class="flex shrink-0 items-center gap-1">
          <button
            type="button"
            class="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 transition hover:bg-white/15"
            :title="t('common.zoom_out', 'Zoom out')"
            @click="zoomOut">
            <ZoomOutIcon class="h-5 w-5" />
          </button>
          <span class="w-12 text-center text-xs tabular-nums text-white/80">{{ Math.round(scale * 100) }}%</span>
          <button
            type="button"
            class="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 transition hover:bg-white/15"
            :title="t('common.zoom_in', 'Zoom in')"
            @click="zoomIn">
            <ZoomInIcon class="h-5 w-5" />
          </button>
          <button
            type="button"
            class="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 transition hover:bg-white/15"
            :title="t('common.rotate', 'Rotate')"
            @click="rotate">
            <RotateCwIcon class="h-5 w-5" />
          </button>
          <button
            type="button"
            class="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 transition hover:bg-white/15"
            :title="t('common.reset_zoom', 'Reset')"
            @click="resetView">
            <Maximize2Icon class="h-5 w-5" />
          </button>
          <a
            :href="src"
            :download="name || 'image'"
            class="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 transition hover:bg-white/15"
            :title="t('common.download', 'Download')"
            @click.stop>
            <DownloadIcon class="h-5 w-5" />
          </a>
          <button
            type="button"
            class="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 transition hover:bg-white/15"
            :title="t('common.close', 'Close')"
            @click="close">
            <XIcon class="h-5 w-5" />
          </button>
        </div>
      </div>
      <!-- image stage -->
      <div
        class="flex flex-1 items-center justify-center overflow-hidden p-4"
        :class="scale > 1 ? 'cursor-grab' : ''"
        @wheel="onWheel"
        @click.self="close"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp">
        <img
          :src="src"
          alt=""
          class="max-h-full max-w-full select-none transition-transform duration-100 ease-out"
          :style="{ transform: stageTransform }"
          draggable="false">
      </div>
    </div>
  </Teleport>
</template>
