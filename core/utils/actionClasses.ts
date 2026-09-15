/**
 * The class list for a server-coloured action (a row action, a show-page button).
 *
 * The backend sends a colour as a Tailwind class — `text-red-500`, `text-gray-900`,
 * `text-primary-700` — chosen for a LIGHT panel. Several of those are invisible on
 * a dark one: `text-gray-900` is near-black on near-black, and the deep `primary`
 * steps are barely separable from the surface. So an action may now carry a second
 * colour for dark mode, and this is what turns the pair into classes.
 *
 * `dark:` is applied here rather than expected from the payload, because the class
 * the backend sends is the same enum in both fields — a caller should be able to
 * write `TailwindClasses::TextGray100` without also remembering a variant prefix. A
 * value that already carries the prefix is passed through untouched, so a payload
 * written either way behaves the same.
 *
 * NOTE: these strings reach the DOM as classes, so the CSS has to exist at build
 * time. Tailwind cannot see a class that lives only in an API response, which is
 * why the layer's `tailwind.config.ts` safelists the enum — plain AND `dark:` — and
 * why a colour outside that list silently does nothing.
 */
export function actionClasses(
	action: { tailwindClasses?: string | null; darkTailwindClasses?: string | null } | null | undefined,
): string[] {
	const classes: string[] = [];

	const light = (action?.tailwindClasses ?? "").trim();
	if (light) classes.push(light);

	const dark = (action?.darkTailwindClasses ?? "").trim();
	for (const token of dark.split(/\s+/).filter(Boolean)) {
		classes.push(token.startsWith("dark:") ? token : `dark:${token}`);
	}

	return classes;
}
