<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { Activity, Cpu, HardDrive, MemoryStick, Server } from "lucide-vue-next";
import { useDynamicUi } from "@ariyatech/dynamic-ui";
import { usePlatform } from "../composables/usePlatform";

/**
 * The dashboard's server-status card (NUXT_INTEGRATION.md §12.11): CPU, memory, disk
 * and uptime of the machine the API runs on, refreshed every few seconds.
 *
 * Switched on and off on the BACKEND only — the ui-settings "Dashboard" tab. While it
 * is on, the brand payload (§11) carries `serverStatus: { url, interval }`; while it is
 * off that key is absent and this renders nothing, so a host places
 * `<DuiServerStatus />` on its dashboard once and never touches it again.
 *
 * Polling pauses while the tab is hidden: a dashboard left open in a background tab
 * all day would otherwise ask the server how busy it is every ten seconds, which is
 * itself a small part of how busy it is.
 */
interface Status {
	hostname?: string | null;
	os?: string | null;
	uptime?: number | null;
	cpu?: { percent: number | null; cores: number | null; load: number[] | null } | null;
	memory?: { total: number; used: number; percent: number; swap_total: number | null; swap_used: number | null } | null;
	disk?: { path: string; total: number; used: number; percent: number } | null;
	taken_at?: string;
}

const { platform } = usePlatform();
const { http, tr } = useDynamicUi();

const card = computed(() => {
	const value = platform.value?.serverStatus;
	return value && typeof value.url === "string" && value.url ? value : null;
});

const status = ref<Status | null>(null);
const failed = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
let stopped = false;

const t = (key: string, fallback: string, params: Record<string, string | number> = {}) =>
	Object.entries(params).reduce((text, [k, v]) => text.replace(`{${k}}`, String(v)), tr(key, fallback));

async function poll(): Promise<void> {
	clearTimeout(timer);
	if (stopped || !card.value) return;

	if (typeof document === "undefined" || document.visibilityState !== "hidden") {
		try {
			const res: any = await http(card.value.url);
			// The switch was turned off since the brand loaded: stop asking.
			if (res?.enabled === false) {
				status.value = null;
				return;
			}
			status.value = res?.status ?? null;
			failed.value = false;
		}
		catch (err: any) {
			// Not this admin's to see (the screen's ability/guard): no card, no retries.
			const code = err?.response?.status ?? err?.status ?? err?.statusCode;
			if (code === 401 || code === 403) {
				status.value = null;
				failed.value = false;
				return;
			}
			failed.value = true;
		}
	}

	timer = setTimeout(poll, Math.max(3, card.value?.interval ?? 10) * 1000);
}

const onVisible = () => {
	if (document.visibilityState === "visible") void poll();
};

onMounted(() => {
	document.addEventListener("visibilitychange", onVisible);
	void poll();
});
onBeforeUnmount(() => {
	stopped = true;
	clearTimeout(timer);
	document.removeEventListener("visibilitychange", onVisible);
});
// Switched on by a ui-settings save in this same session (the brand refreshes).
watch(() => card.value?.url, (url, old) => {
	if (url && url !== old) void poll();
});

function bytes(value: number | null | undefined): string {
	if (value == null) return "—";
	const units = ["B", "KB", "MB", "GB", "TB"];
	let n = value;
	let i = 0;
	while (n >= 1024 && i < units.length - 1) {
		n /= 1024;
		i++;
	}
	return `${n.toFixed(n >= 100 || i === 0 ? 0 : 1)} ${units[i]}`;
}

function duration(seconds: number | null | undefined): string {
	if (seconds == null) return "—";
	const d = Math.floor(seconds / 86400);
	const h = Math.floor((seconds % 86400) / 3600);
	const m = Math.floor((seconds % 3600) / 60);
	return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
}

/** Green / amber / red, by how full the meter is. */
function tone(percent: number | null | undefined): string {
	if (percent == null) return "bg-gray-300 dark:bg-white/20";
	if (percent >= 90) return "bg-red-500";
	if (percent >= 70) return "bg-amber-500";
	return "bg-emerald-500";
}

const meters = computed(() => {
	const s = status.value;
	if (!s) return [];
	return [
		{
			key: "cpu",
			icon: Cpu,
			label: t("server.cpu", "CPU"),
			percent: s.cpu?.percent ?? null,
			detail: [
				s.cpu?.cores ? t("server.cores", "{n} cores", { n: s.cpu.cores }) : null,
				s.cpu?.load ? `${t("server.load", "Load")} ${s.cpu.load.map((v) => v.toFixed(2)).join(" · ")}` : null,
			].filter(Boolean).join(" — "),
		},
		{
			key: "memory",
			icon: MemoryStick,
			label: t("server.memory", "Memory"),
			percent: s.memory?.percent ?? null,
			detail: s.memory
				? [
					t("server.of", "{used} of {total}", { used: bytes(s.memory.used), total: bytes(s.memory.total) }),
					s.memory.swap_total ? `${t("server.swap", "Swap")} ${bytes(s.memory.swap_used)} / ${bytes(s.memory.swap_total)}` : null,
				].filter(Boolean).join(" — ")
				: "",
		},
		{
			key: "disk",
			icon: HardDrive,
			label: t("server.disk", "Disk"),
			percent: s.disk?.percent ?? null,
			detail: s.disk ? t("server.of", "{used} of {total}", { used: bytes(s.disk.used), total: bytes(s.disk.total) }) : "",
		},
	];
});

const updated = computed(() =>
	status.value?.taken_at ? new Date(status.value.taken_at).toLocaleTimeString() : "",
);
</script>

<template>
  <section
    v-if="card && (status || failed)"
    class="dashboard-card flex min-w-0 flex-col p-5">
    <header class="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div class="flex min-w-0 items-start gap-3">
        <Server class="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div class="min-w-0">
          <h3 class="truncate text-base font-bold text-gray-900 dark:text-white">
            {{ t("server.title", "Server status") }}
          </h3>
          <p
            v-if="status?.hostname || status?.os"
            class="mt-0.5 truncate text-sm text-gray-500 dark:text-gray-400"
            dir="ltr">
            {{ [status?.hostname, status?.os].filter(Boolean).join(" · ") }}
          </p>
        </div>
      </div>
      <div class="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
        <span
          v-if="status?.uptime != null"
          class="inline-flex items-center gap-1">
          <Activity class="h-3.5 w-3.5" />
          {{ t("server.uptime", "Uptime") }}: <span dir="ltr">{{ duration(status.uptime) }}</span>
        </span>
        <span v-if="updated">{{ t("server.updated", "Updated {time}", { time: updated }) }}</span>
      </div>
    </header>

    <p
      v-if="failed && !status"
      class="text-sm text-red-600 dark:text-red-400">
      {{ t("server.error", "Could not read the server status") }}
    </p>

    <div
      v-else
      class="grid gap-4 sm:grid-cols-3">
      <div
        v-for="meter in meters"
        :key="meter.key"
        class="min-w-0 rounded-xl border border-gray-100 p-4 dark:border-white/10">
        <div class="flex items-center justify-between gap-2">
          <span class="inline-flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-200">
            <component
              :is="meter.icon"
              class="h-4 w-4 text-gray-400" />
            {{ meter.label }}
          </span>
          <span
            class="text-lg font-bold text-gray-900 dark:text-white"
            dir="ltr">
            {{ meter.percent == null ? "—" : `${meter.percent}%` }}
          </span>
        </div>
        <div
          class="mt-3 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10"
          role="meter"
          :aria-label="meter.label"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="meter.percent ?? undefined">
          <div
            class="h-full rounded-full transition-all duration-500"
            :class="tone(meter.percent)"
            :style="{ width: `${Math.max(0, Math.min(100, meter.percent ?? 0))}%` }" />
        </div>
        <p
          class="mt-2 truncate text-xs text-gray-500 dark:text-gray-400"
          dir="ltr"
          :title="meter.detail">
          {{ meter.percent == null && !meter.detail ? t("server.unavailable", "Not available on this server") : meter.detail }}
        </p>
      </div>
    </div>
  </section>
</template>
