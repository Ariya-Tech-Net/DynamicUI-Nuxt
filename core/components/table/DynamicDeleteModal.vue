<script setup lang="ts">
import { ref } from 'vue'
import BaseModal from '../base/BaseModal.vue'
import BaseButton from '../form/BaseButton.vue'
import {OctagonAlert} from 'lucide-vue-next';
import { useDynamicUi } from '../../context'

const props = defineProps<{ isOpen: boolean, deleteLink: string }>()
// `deleted` fires only on a successful delete (distinct from `close`, which also
// fires on cancel) — lets hosts refetch/navigate without guessing the outcome.
const emits = defineEmits(['close', 'deleted'])
const { http, notify, tr } = useDynamicUi()
const closeTrigger = ref(props.isOpen)
const isDeleting = ref(false)

async function deleteWorker()
{
	isDeleting.value = true
	const response = await http(props.deleteLink, {
		method: 'DELETE',
	}).then((data: any) => {
		notify.success(data?.message || tr('ui.deleted', 'Deleted successfully'));
		closeTrigger.value = false
		emits('deleted')
		emits('close')
		isDeleting.value = false
	}).catch(({data}: any) => {
		notify.error(data?.message || tr('ui.delete_failed', 'Delete failed'));
		isDeleting.value = false
		closeTrigger.value = false
	})
}


</script>

<template>
  <BaseModal
    :is-open="closeTrigger"
    size="md"
    :title="tr('ui.delete_title', 'Delete confirmation')"
    @close="$emit('close')">
    <div class="flex gap-4">
      <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-100 dark:bg-red-500/15">
        <OctagonAlert class="h-6 w-6 text-red-600 dark:text-red-400" />
      </div>
      <p class="pt-1.5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
        {{ tr('ui.delete_message', 'Are you sure you want to delete this item? This action can’t be undone.') }}
      </p>
    </div>
    <template #footer>
      <div class="flex justify-end gap-2">
        <BaseButton
          :title="tr('ui.cancel', 'Cancel')"
          variant="secondary"
          @click="closeTrigger=false" />
        <BaseButton
          :title="tr('ui.delete', 'Delete')"
          variant="danger"
          :is-loading="isDeleting"
          @click.prevent="deleteWorker" />
      </div>
    </template>
  </BaseModal>
</template>


