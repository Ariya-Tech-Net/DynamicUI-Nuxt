<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { Eraser, PenLine } from "lucide-vue-next";
import { useDynamicUi } from "../../context";

// A signature pad (type: "signature"). Submits a base64 PNG data URL.
//
// Pointer events (not mouse+touch pairs) so one code path covers mouse, finger and
// stylus. No dependency — a signature is a polyline, not a reason to ship a library.
const props = withDefaults(
	defineProps<{
		/** A `data:` URL (freshly signed) or an `https://…` URL (the stored signature). */
		modelValue?: string | null;
		penColor?: string;
		height?: number;
		label?: string;
		required?: boolean;
		disabled?: boolean;
		error?: string;
		helper?: string;
	}>(),
	{ penColor: "#111827", height: 200 },
);

const emit = defineEmits<{ "update:modelValue": [value: string | null] }>();

const { tr: t } = useDynamicUi();

const canvas = ref<HTMLCanvasElement | null>(null);
const drawing = ref(false);
const hasInk = ref(false);

// On EDIT the value is the STORED URL, not a data URL — that is how "unchanged"
// is told apart from "re-signed". Show it as an image and keep the canvas out of
// the way until the user chooses to sign again; otherwise an untouched edit would
// blank the signature the moment the form loads.
const storedUrl = computed(() =>
	props.modelValue && !props.modelValue.startsWith("data:") ? props.modelValue : null,
);
const resigning = ref(false);
const showCanvas = computed(() => !storedUrl.value || resigning.value);

let ctx: CanvasRenderingContext2D | null = null;

/**
 * Size the backing store to the device pixel ratio. A canvas drawn at CSS pixels on
 * a 2x/3x screen produces a visibly blurry signature — and the exported PNG is what
 * gets archived, so the fuzz is permanent.
 */
function resize() {
	const el = canvas.value;
	if (!el) {
		return;
	}

	const dpr = window.devicePixelRatio || 1;
	const rect = el.getBoundingClientRect();
	if (!rect.width) {
		return;
	}

	// Preserve what's drawn — resizing a canvas (even to the same size) clears it,
	// and a mobile browser fires resize when the URL bar hides.
	const previous = hasInk.value ? el.toDataURL("image/png") : null;

	el.width = Math.round(rect.width * dpr);
	el.height = Math.round(props.height * dpr);

	ctx = el.getContext("2d");
	if (!ctx) {
		return;
	}
	ctx.scale(dpr, dpr);
	ctx.lineCap = "round";
	ctx.lineJoin = "round";
	ctx.lineWidth = 2;
	ctx.strokeStyle = props.penColor;

	if (previous) {
		const img = new Image();
		img.onload = () => ctx?.drawImage(img, 0, 0, rect.width, props.height);
		img.src = previous;
	}
}

const pointFrom = (event: PointerEvent) => {
	const rect = (event.currentTarget as HTMLCanvasElement).getBoundingClientRect();
	return { x: event.clientX - rect.left, y: event.clientY - rect.top };
};

function start(event: PointerEvent) {
	if (props.disabled || !ctx) {
		return;
	}
	drawing.value = true;
	// Keep receiving moves when the pointer leaves the canvas mid-stroke, so a
	// signature that runs off the edge doesn't leave a dangling stroke.
	(event.currentTarget as HTMLCanvasElement).setPointerCapture(event.pointerId);
	const { x, y } = pointFrom(event);
	ctx.beginPath();
	ctx.moveTo(x, y);
}

function move(event: PointerEvent) {
	if (!drawing.value || !ctx) {
		return;
	}
	// The canvas has `touch-action: none`, so this won't fight page scrolling.
	const { x, y } = pointFrom(event);
	ctx.lineTo(x, y);
	ctx.stroke();
	hasInk.value = true;
}

function end() {
	if (!drawing.value) {
		return;
	}
	drawing.value = false;
	commit();
}

function commit() {
	const el = canvas.value;
	if (!el || !hasInk.value) {
		return;
	}
	emit("update:modelValue", el.toDataURL("image/png"));
}

function clear() {
	const el = canvas.value;
	if (!el || !ctx || props.disabled) {
		return;
	}
	ctx.clearRect(0, 0, el.width, el.height);
	hasInk.value = false;
	emit("update:modelValue", null);
}

function resign() {
	resigning.value = true;
	// The canvas only exists after this flips, so size it on the next frame.
	requestAnimationFrame(resize);
}

watch(() => props.penColor, (color) => {
	if (ctx) {
		ctx.strokeStyle = color;
	}
});

onMounted(() => {
	resize();
	window.addEventListener("resize", resize);
});
onBeforeUnmount(() => window.removeEventListener("resize", resize));
</script>

<template>
  <div>
    <label
      v-if="label"
      class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-200">
      {{ label }}
      <span
        v-if="required"
        class="text-red-500">*</span>
    </label>

    <!-- Already signed, and not re-signing: show what's stored. -->
    <div
      v-if="!showCanvas"
      class="relative overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-white/10">
      <img
        :src="storedUrl!"
        alt=""
        class="w-full object-contain"
        :style="{ height: `${height}px` }">
      <button
        v-if="!disabled"
        type="button"
        class="ui-btn ui-btn--secondary absolute bottom-2 end-2 flex items-center gap-1.5 !py-1.5 !text-xs"
        @click="resign">
        <PenLine class="h-3.5 w-3.5" />
        {{ t("ui.sign_again", "Sign again") }}
      </button>
    </div>

    <div
      v-else
      class="relative overflow-hidden rounded-xl border-2 border-dashed border-gray-200 bg-white dark:border-white/10">
      <canvas
        ref="canvas"
        class="block w-full touch-none"
        :class="disabled ? 'cursor-not-allowed' : 'cursor-crosshair'"
        :style="{ height: `${height}px` }"
        @pointerdown="start"
        @pointermove="move"
        @pointerup="end"
        @pointercancel="end" />

      <p
        v-if="!hasInk"
        class="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-gray-300 dark:text-gray-600">
        {{ t("ui.sign_here", "Sign here") }}
      </p>

      <button
        v-if="hasInk && !disabled"
        type="button"
        class="ui-btn ui-btn--secondary absolute bottom-2 end-2 flex items-center gap-1.5 !py-1.5 !text-xs"
        @click="clear">
        <Eraser class="h-3.5 w-3.5" />
        {{ t("ui.clear", "Clear") }}
      </button>
    </div>

    <p
      v-if="helper && !error"
      class="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
      {{ helper }}
    </p>
    <p
      v-if="error"
      class="mt-1.5 text-xs text-red-500">
      {{ error }}
    </p>
  </div>
</template>
