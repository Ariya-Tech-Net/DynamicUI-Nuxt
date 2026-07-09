<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import {
	UploadCloudIcon, Trash2Icon, EyeIcon, ZoomInIcon, ZoomOutIcon,
	RotateCwIcon, DownloadIcon, XIcon, Maximize2Icon,
} from "lucide-vue-next"
import { useDynamicUi } from '../../context'
const { tr: t } = useDynamicUi()

const props = withDefaults(
	defineProps<{
		modelValue?: string | File | null
		label?: string
		required?: boolean
		error?: string
		helper?: string
		removable?: boolean
		disabled?: boolean
		readonly?: boolean
	}>(),
	{
		removable: true,
		disabled: false,
		readonly: false,
	}
)

// disabled or readonly → no picking, dropping or removing.
const locked = computed(() => props.disabled || props.readonly)

const emit = defineEmits<{
	(e: 'update:modelValue', value: string): void
	(e: 'file-selected', file: File | null): void
}>()

const imageSrc = ref(typeof props.modelValue === 'string' ? props.modelValue : '')
const fileName = ref('')
const fileSize = ref<number | null>(null)
const isDragging = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

const hasImage = computed(() => !!imageSrc.value)

// Human-readable size.
const prettySize = computed(() => {
	const b = fileSize.value
	if (b == null) return ''
	if (b < 1024) return `${b} B`
	if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
	return `${(b / 1024 / 1024).toFixed(1)} MB`
})

// Existing record → the value is a URL: derive a name from the path and fetch the
// byte size with a HEAD request (best-effort; CORS may block it, then size is
// just hidden).
async function fetchRemoteSize(url: string) {
	if (typeof window === 'undefined') return
	try {
		const res = await fetch(url, { method: 'HEAD' })
		const len = res.headers.get('content-length')
		if (len && imageSrc.value === url) fileSize.value = Number(len)
	} catch { /* CORS / network — leave size unknown */ }
}

// Keep the preview in sync when the parent swaps the value (e.g. edit-form load).
watch(
	() => props.modelValue,
	(val) => {
		// The value round-trips through the parent's formData as a File after a
		// pick — ignore non-string values; the base64 preview is already set
		// locally in handleFile(). Only strings (a URL or "") drive the preview.
		if (typeof val !== 'string') return
		if (val === imageSrc.value) return
		imageSrc.value = val || ''
		fileSize.value = null
		if (val && !val.startsWith('data:')) {
			fileName.value = decodeURIComponent(val.split('/').pop()?.split('?')[0] ?? '')
			void fetchRemoteSize(val)
		} else if (!val) {
			fileName.value = ''
		}
	},
	{ immediate: true },
)

function handleFile(file: File) {
	if (!file || !file.type.startsWith('image/')) return
	fileName.value = file.name
	fileSize.value = file.size
	const reader = new FileReader()
	reader.onload = (e) => {
		const base64 = e.target?.result as string
		imageSrc.value = base64
		emit('update:modelValue', base64)
		emit('file-selected', file)
	}
	reader.readAsDataURL(file)
}

function onFileChange(event: Event) {
	const input = event.target as HTMLInputElement
	if (input.files?.length) handleFile(input.files[0])
	input.value = '' // allow re-picking the same file
}

function openPicker() {
	if (locked.value) return
	fileInput.value?.click()
}

function onDrop(e: DragEvent) {
	e.preventDefault()
	isDragging.value = false
	if (locked.value) return
	const file = e.dataTransfer?.files?.[0]
	if (file) handleFile(file)
}
function onDragOver(e: DragEvent) {
	e.preventDefault()
	if (locked.value) return
	isDragging.value = true
}
function onDragLeave() { isDragging.value = false }

function removeImage() {
	imageSrc.value = ''
	fileName.value = ''
	fileSize.value = null
	emit('update:modelValue', '')
	emit('file-selected', null)
}

// ── Lightbox: zoom (buttons/wheel/keys), rotate, pan, download ─────────────────
const lightboxOpen = ref(false)
const scale = ref(1)
const rotation = ref(0)
const tx = ref(0)
const ty = ref(0)
const MIN = 0.25, MAX = 5, STEP = 0.25

const zoomIn = () => { scale.value = Math.min(MAX, +(scale.value + STEP).toFixed(2)) }
const zoomOut = () => { scale.value = Math.max(MIN, +(scale.value - STEP).toFixed(2)) }
const resetView = () => { scale.value = 1; rotation.value = 0; tx.value = 0; ty.value = 0 }
const rotate = () => { rotation.value = (rotation.value + 90) % 360 }

function openLightbox() {
	if (!hasImage.value) return
	resetView()
	lightboxOpen.value = true
}
function closeLightbox() { lightboxOpen.value = false }

function onWheel(e: WheelEvent) {
	e.preventDefault()
	if (e.deltaY < 0) zoomIn()
	else zoomOut()
}

// Drag-to-pan once zoomed in.
let dragging = false, sx = 0, sy = 0
function onPointerDown(e: PointerEvent) {
	if (scale.value <= 1) return
	dragging = true
	sx = e.clientX - tx.value
	sy = e.clientY - ty.value
	;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
}
function onPointerMove(e: PointerEvent) {
	if (!dragging) return
	tx.value = e.clientX - sx
	ty.value = e.clientY - sy
}
function onPointerUp() { dragging = false }

function onKey(e: KeyboardEvent) {
	if (!lightboxOpen.value) return
	if (e.key === 'Escape') closeLightbox()
	else if (e.key === '+' || e.key === '=') zoomIn()
	else if (e.key === '-' || e.key === '_') zoomOut()
}

watch(lightboxOpen, (open) => {
	if (typeof document === 'undefined') return
	document.body.style.overflow = open ? 'hidden' : ''
	if (open) document.addEventListener('keydown', onKey)
	else document.removeEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
	if (typeof document === 'undefined') return
	document.removeEventListener('keydown', onKey)
	document.body.style.overflow = ''
})

const dropClass = computed(() => {
	if (locked.value) return 'border-gray-300 dark:border-gray-600 cursor-not-allowed opacity-60'
	return isDragging.value
		? 'border-primary bg-primary/5 dark:bg-primary/10 cursor-pointer'
		: 'border-gray-300 hover:border-primary/50 dark:border-gray-600 dark:hover:border-primary/50 cursor-pointer'
})

const stageTransform = computed(
	() => `translate(${tx.value}px, ${ty.value}px) scale(${scale.value}) rotate(${rotation.value}deg)`,
)
</script>

<template>
  <div class="w-full space-y-2">
    <!-- Label (matches the other form inputs) -->
    <label
      v-if="label"
      class="block text-sm font-medium text-gray-700 dark:text-gray-200">
      {{ label }}
      <span
        v-if="required"
        class="text-red-500">*</span>
    </label>

    <input
      ref="fileInput"
      type="file"
      accept="image/*"
      class="hidden"
      :disabled="locked"
      @change="onFileChange">

    <!-- Empty: compact, normal-input-height dropzone -->
    <div
      v-if="!hasImage"
      class="group flex w-full items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3 transition-all duration-200"
      :class="dropClass"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop"
      @click="openPicker">
      <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition-transform duration-200 group-hover:scale-105 dark:bg-primary/20">
        <UploadCloudIcon class="h-5 w-5" />
      </div>
      <div class="min-w-0">
        <p
          class="truncate text-sm font-medium text-gray-600 dark:text-gray-200"
          v-text="t('common.DragImageHere', 'Drag image here')" />
        <p class="truncate text-xs text-gray-400">
          {{ t('common.OrClickToUpload', 'or click to upload') }}
        </p>
      </div>
    </div>

    <!-- Selected: compact detail card (thumbnail + name + size + actions). Also a
         drop target so you can drag a new image over it to replace. -->
    <div
      v-else
      class="flex items-center gap-3 rounded-xl border bg-gray-50 p-2 transition-all dark:bg-gray-800/60"
      :class="isDragging && !locked
        ? 'border-primary ring-2 ring-primary/20'
        : 'border-gray-200 dark:border-white/10'"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop">
      <button
        type="button"
        class="h-11 w-11 shrink-0 overflow-hidden rounded-lg ring-1 ring-black/5 transition hover:ring-primary/40"
        :title="t('common.view', 'View')"
        @click="openLightbox">
        <img
          :src="imageSrc"
          alt=""
          class="h-full w-full object-cover">
      </button>
      <div class="min-w-0 flex-1">
        <p
          class="truncate text-sm font-medium text-gray-800 dark:text-gray-100"
          :title="fileName">
          {{ fileName || t('common.image', 'Image') }}
        </p>
        <p
          v-if="prettySize"
          class="text-xs text-gray-400">
          {{ prettySize }}
        </p>
      </div>
      <button
        type="button"
        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 transition hover:bg-gray-200 hover:text-primary dark:hover:bg-white/10"
        :title="t('common.view', 'View')"
        @click="openLightbox">
        <EyeIcon class="h-4 w-4" />
      </button>
      <button
        v-if="!locked"
        type="button"
        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 transition hover:bg-gray-200 hover:text-primary dark:hover:bg-white/10"
        :title="t('common.OrClickToUpload', 'Replace')"
        @click="openPicker">
        <UploadCloudIcon class="h-4 w-4" />
      </button>
      <button
        v-if="removable && !locked"
        type="button"
        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 transition hover:bg-red-500/10 hover:text-red-600"
        :title="t('ui.delete', 'Delete')"
        @click="removeImage">
        <Trash2Icon class="h-4 w-4" />
      </button>
    </div>

    <!-- error / helper -->
    <p
      v-if="error"
      class="text-xs text-red-500">
      {{ error }}
    </p>
    <p
      v-else-if="helper"
      class="text-xs text-gray-400">
      {{ helper }}
    </p>

    <!-- Lightbox -->
    <Teleport to="body">
      <div
        v-if="lightboxOpen"
        class="fixed inset-0 z-[200] flex flex-col bg-black/90 backdrop-blur-sm"
        @click.self="closeLightbox">
        <!-- toolbar -->
        <div class="flex items-center justify-between gap-3 p-3 text-white">
          <span
            class="min-w-0 truncate text-sm text-white/80"
            :title="fileName">{{ fileName }}</span>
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
              :href="imageSrc"
              :download="fileName || 'image'"
              class="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 transition hover:bg-white/15"
              :title="t('common.download', 'Download')"
              @click.stop>
              <DownloadIcon class="h-5 w-5" />
            </a>
            <button
              type="button"
              class="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 transition hover:bg-white/15"
              :title="t('common.close', 'Close')"
              @click="closeLightbox">
              <XIcon class="h-5 w-5" />
            </button>
          </div>
        </div>
        <!-- image stage -->
        <div
          class="flex flex-1 items-center justify-center overflow-hidden p-4"
          :class="scale > 1 ? 'cursor-grab' : ''"
          @wheel="onWheel"
          @click.self="closeLightbox"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp">
          <img
            :src="imageSrc"
            alt=""
            class="max-h-full max-w-full select-none transition-transform duration-100 ease-out"
            :style="{ transform: stageTransform }"
            draggable="false">
        </div>
      </div>
    </Teleport>
  </div>
</template>
