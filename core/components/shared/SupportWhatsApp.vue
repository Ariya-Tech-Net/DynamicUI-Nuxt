<script setup lang="ts">
import { computed } from "vue";
import { MessageCircle } from "lucide-vue-next";
import { useDynamicUi } from "../../context";
import { whatsappLink } from "./whatsapp";

// "Chat with us" on WhatsApp (§18.2). No number, no button — a link to nobody is
// worse than none. `floating` pins it to the bottom end corner.
const props = withDefaults(defineProps<{ phone?: string | null; message?: string | null; label?: string | null; floating?: boolean }>(), {
	phone: null,
	message: null,
	label: null,
	floating: false,
});
const { tr: t } = useDynamicUi();
const href = computed(() => whatsappLink(props.phone, props.message));
</script>

<template>
  <a
    v-if="href"
    :href="href"
    target="_blank"
    rel="noopener"
    class="inline-flex items-center gap-2 rounded-full bg-[#25D366] font-semibold text-white shadow-lg transition hover:brightness-95 active:scale-95"
    :class="floating ? 'fixed bottom-5 end-5 z-40 px-4 py-3' : 'px-4 py-2 text-sm'">
    <MessageCircle class="size-5" />
    <span>{{ label ?? t("ui.whatsapp_support") }}</span>
  </a>
</template>
