<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import {
	UploadCloudIcon, Trash2Icon, DownloadIcon,
	FileIcon, FileTextIcon, FileSpreadsheetIcon, FileArchiveIcon,
	FileAudioIcon, FileVideoIcon, FileImageIcon, FileCodeIcon,
} from 'lucide-vue-next'
import { useDynamicUi } from '../../context'

// The picker for a `type: "file"` field (NUXT_INTEGRATION.md §2). Sibling of
// BaseImageInput, which this deliberately is NOT: that one hard-filters
// `file.type.startsWith('image/')`, so pointing it at a `file` field made picking
// a PDF or a spreadsheet do nothing at all. This accepts ANY file, and shows an
// extension-appropriate icon + name + size — except an image/video file, which
// gets an actual thumbnail (no lightbox; the download link covers viewing full-size).
//
// Contract (same as BaseImageInput so the two are interchangeable in the form):
//   • `modelValue` in  — the STORED value: a URL string in edit mode, else empty.
//   • `file-selected`  — the picked File, or null when cleared. This is what the
//     dynamic form listens to; it puts the File straight into formData, which is
//     what makes submitForm switch to multipart.
//   • `update:modelValue` — the stored value only: '' once the user picks a new
//     file (nothing is uploaded yet) or clears it. The File never travels here.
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
		/** Optional `accept` filter, e.g. ".pdf,.docx". Omitted ⇒ any file. */
		accept?: string
	}>(),
	{
		removable: true,
		disabled: false,
		readonly: false,
	},
)

const { tr: t } = useDynamicUi()

// disabled or readonly → no picking, dropping or removing.
const locked = computed(() => props.disabled || props.readonly)

const emit = defineEmits<{
	(e: 'update:modelValue', value: string): void
	(e: 'file-selected', file: File | null): void
}>()

// The already-stored file's URL (edit mode). Cleared the moment the user picks a
// new one, because that file only exists locally until the form is submitted —
// leaving the old link on screen next to the new name would be a lie.
const storedUrl = ref('')
const fileName = ref('')
const fileSize = ref<number | null>(null)
const isDragging = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

const hasFile = computed(() => !!fileName.value || !!storedUrl.value)

// Human-readable size (identical rules to BaseImageInput).
const prettySize = computed(() => {
	const b = fileSize.value
	if (b == null) return ''
	if (b < 1024) return `${b} B`
	if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
	return `${(b / 1024 / 1024).toFixed(1)} MB`
})

const extension = computed(() => {
	const name = fileName.value
	const dot = name.lastIndexOf('.')
	return dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
})

// A glyph per family, so a row of attachments is scannable without reading names.
const EXTENSION_ICONS: Record<string, typeof FileIcon> = {
	pdf: FileTextIcon, doc: FileTextIcon, docx: FileTextIcon, txt: FileTextIcon, rtf: FileTextIcon, md: FileTextIcon,
	xls: FileSpreadsheetIcon, xlsx: FileSpreadsheetIcon, csv: FileSpreadsheetIcon, ods: FileSpreadsheetIcon,
	zip: FileArchiveIcon, rar: FileArchiveIcon, '7z': FileArchiveIcon, tar: FileArchiveIcon, gz: FileArchiveIcon,
	mp3: FileAudioIcon, wav: FileAudioIcon, ogg: FileAudioIcon, m4a: FileAudioIcon,
	mp4: FileVideoIcon, mov: FileVideoIcon, avi: FileVideoIcon, mkv: FileVideoIcon, webm: FileVideoIcon,
	png: FileImageIcon, jpg: FileImageIcon, jpeg: FileImageIcon, gif: FileImageIcon, svg: FileImageIcon, webp: FileImageIcon,
	json: FileCodeIcon, xml: FileCodeIcon, html: FileCodeIcon, js: FileCodeIcon, ts: FileCodeIcon, sql: FileCodeIcon,
}
const fileIcon = computed(() => EXTENSION_ICONS[extension.value] ?? FileIcon)

// Image/video files get an actual thumbnail instead of the extension glyph.
const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp'])
const VIDEO_EXTS = new Set(['mp4', 'mov', 'avi', 'mkv', 'webm'])
const mediaKind = computed<'image' | 'video' | null>(() => {
	if (IMAGE_EXTS.has(extension.value)) return 'image'
	if (VIDEO_EXTS.has(extension.value)) return 'video'
	return null
})

// A freshly picked file has no URL yet, so its thumbnail comes from a local
// object URL instead — revoked whenever it's replaced/cleared/unmounted so we
// don't leak blob refs.
const localPreviewUrl = ref('')
function revokeLocalPreview() {
	if (localPreviewUrl.value) URL.revokeObjectURL(localPreviewUrl.value)
	localPreviewUrl.value = ''
}
onBeforeUnmount(revokeLocalPreview)

const previewSrc = computed(() => localPreviewUrl.value || storedUrl.value)

// Existing record → the value is a URL: derive a name from the path and fetch the
// byte size with a HEAD request (best-effort; CORS may block it, then size is
// just hidden). Same approach as BaseImageInput.
async function fetchRemoteSize(url: string) {
	if (typeof window === 'undefined') return
	try {
		const res = await fetch(url, { method: 'HEAD' })
		const len = res.headers.get('content-length')
		if (len && storedUrl.value === url) fileSize.value = Number(len)
	} catch { /* CORS / network — leave size unknown */ }
}

// Keep the card in sync when the parent swaps the value (e.g. edit-form load).
// The value round-trips through the parent's formData as a File after a pick, so
// only strings drive this — a File here would blow away the name we just set.
watch(
	() => props.modelValue,
	(val) => {
		if (typeof val !== 'string') return
		if (val === storedUrl.value) return
		revokeLocalPreview()
		storedUrl.value = val || ''
		fileSize.value = null
		fileName.value = val
			? decodeURIComponent(val.split('/').pop()?.split('?')[0] ?? '')
			: ''
		if (val) void fetchRemoteSize(val)
	},
	{ immediate: true },
)

// No type filter here — that restriction is exactly the bug this component
// exists to fix. `accept` (when the caller sets one) already guides the picker,
// and the backend is the real validator.
function handleFile(file: File) {
	if (!file) return
	fileName.value = file.name
	fileSize.value = file.size
	storedUrl.value = ''
	revokeLocalPreview()
	if (mediaKind.value) localPreviewUrl.value = URL.createObjectURL(file)
	emit('update:modelValue', '')
	emit('file-selected', file)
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

function removeFile() {
	storedUrl.value = ''
	fileName.value = ''
	fileSize.value = null
	revokeLocalPreview()
	emit('update:modelValue', '')
	emit('file-selected', null)
}

const dropClass = computed(() => {
	if (locked.value) return 'border-gray-300 dark:border-gray-600 cursor-not-allowed opacity-60'
	return isDragging.value
		? 'border-primary bg-primary/5 dark:bg-primary/10 cursor-pointer'
		: 'border-gray-300 hover:border-primary/50 dark:border-gray-600 dark:hover:border-primary/50 cursor-pointer'
})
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
      :accept="accept"
      class="hidden"
      :disabled="locked"
      @change="onFileChange">

    <!-- Empty: compact, normal-input-height dropzone -->
    <div
      v-if="!hasFile"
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
          v-text="t('common.DragFileHere', 'Drag file here')" />
        <p class="truncate text-xs text-gray-400">
          {{ t('common.OrClickToUpload', 'or click to upload') }}
        </p>
      </div>
    </div>

    <!-- Selected: compact detail card (icon + name + size + actions). Also a drop
         target, so a new file can be dragged over it to replace the current one. -->
    <div
      v-else
      class="flex items-center gap-3 rounded-xl border bg-gray-50 p-2 transition-all dark:bg-gray-800/60"
      :class="isDragging && !locked
        ? 'border-primary ring-2 ring-primary/20'
        : 'border-gray-200 dark:border-white/10'"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop">
      <div class="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary/10 text-primary ring-1 ring-black/5">
        <img
          v-if="mediaKind === 'image' && previewSrc"
          :src="previewSrc"
          alt=""
          class="h-full w-full object-cover">
        <video
          v-else-if="mediaKind === 'video' && previewSrc"
          :src="previewSrc"
          muted
          playsinline
          preload="metadata"
          class="h-full w-full object-cover" />
        <component
          :is="fileIcon"
          v-else
          class="h-5 w-5" />
      </div>
      <div class="min-w-0 flex-1">
        <p
          class="truncate text-sm font-medium text-gray-800 dark:text-gray-100"
          :title="fileName">
          {{ fileName || t('common.file', 'File') }}
        </p>
        <p
          v-if="prettySize"
          class="text-xs text-gray-400">
          {{ prettySize }}
        </p>
      </div>

      <!-- Only the ALREADY-STORED file can be opened; a freshly picked one has no
           URL yet, so no dead link is offered for it. -->
      <a
        v-if="storedUrl"
        :href="storedUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 transition hover:bg-gray-200 hover:text-primary dark:hover:bg-white/10"
        :title="t('common.download', 'Download')">
        <DownloadIcon class="h-4 w-4" />
      </a>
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
        @click="removeFile">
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
  </div>
</template>
