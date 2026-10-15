import { onMounted, ref, type Ref } from "vue";

/**
 * Row density for every table on the page — "comfortable" (the theme's own padding)
 * or "compact" (tighter rows, more of them on screen).
 *
 * ONE shared ref, not one per table: it is a reading preference, so switching it on
 * the customers table should not leave the orders table where it was.
 *
 * Remembered in `localStorage`, which is the right store for this — a per-viewer
 * convenience that may vanish (a private window, cleared site data) and costs nothing
 * when it does. It is read in `onMounted`, never during setup: the server has no
 * storage, so reading it during render would make SSR say "comfortable" and the client
 * say "compact" — a hydration mismatch on every cell.
 */
export type TableDensity = "comfortable" | "compact";

const STORAGE_KEY = "dui:table-density";
const density = ref<TableDensity>("comfortable");
let restored = false;

function persist(value: TableDensity) {
	try {
		localStorage.setItem(STORAGE_KEY, value);
	}
	catch {
		// Storage blocked (private mode, a sandboxed frame) — the toggle still works for
		// this page view, it just is not remembered.
	}
}

export function useTableDensity(): { density: Ref<TableDensity>; toggle: () => void } {
	onMounted(() => {
		if (restored) return;
		restored = true;
		try {
			const saved = localStorage.getItem(STORAGE_KEY);
			if (saved === "compact" || saved === "comfortable") density.value = saved;
		}
		catch {
			// See persist().
		}
	});

	const toggle = () => {
		density.value = density.value === "compact" ? "comfortable" : "compact";
		persist(density.value);
	};

	return { density, toggle };
}
