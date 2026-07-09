import { ref, computed } from "vue"

export function useModal<T = any>() {
  const isOpen = ref(false)
  const selectedItem = ref<T | null>(null)

  const openCreateModal = () => {
    selectedItem.value = null
    isOpen.value = true
  }

  const openEditModal = (item: T) => {
    selectedItem.value = { ...item } as T
    isOpen.value = true
  }

  const closeModal = () => {
    isOpen.value = false
    selectedItem.value = null
  }

  const isEdit = computed(() => !!selectedItem.value)

  return {
    isOpen,
    selectedItem,
    isEdit,
    openCreateModal,
    openEditModal,
    closeModal
  }
}
