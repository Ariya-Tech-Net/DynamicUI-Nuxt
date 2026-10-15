import type { Component } from "vue";

// The rest of the Lucide set, loaded on demand (see eagerIcons.ts for the bundled 50).
//
// ONE dynamic import of the whole module, not one per icon: a per-icon deep import
// (`lucide-vue-next/dist/esm/icons/store.js`) would tie this package to lucide's file
// layout, miss its aliases (`Edit` → `square-pen.js`), and in a Vite dev server every
// new deep path re-runs the dependency optimiser and reloads the page. The bundler
// emits the module as its own chunk, so the main bundle keeps only the eager icons,
// and the chunk is fetched once — the first time a page shows a lazy name.

type IconModule = Record<string, unknown>;

let pending: Promise<IconModule> | null = null;
let loaded: IconModule | null = null;

/** Starts the fetch (once) and resolves with the full icon module. */
export function loadIconModule(): Promise<IconModule> {
	pending ??= import("lucide-vue-next").then((mod) => {
		loaded = mod as unknown as IconModule;
		return loaded;
	});
	return pending;
}

/**
 * The component for `name` from an ALREADY-loaded module, or undefined when the
 * module has not arrived yet. Lets a page reached by client-side navigation render a
 * lazy icon straight away instead of flashing its placeholder.
 *
 * Own properties only: `mod["constructor"]` would hand <component :is> a function.
 */
export function loadedIcon(name: string): Component | null | undefined {
	if (!loaded) return undefined;
	return Object.prototype.hasOwnProperty.call(loaded, name) ? (loaded[name] as Component) : null;
}
