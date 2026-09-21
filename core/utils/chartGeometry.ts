// The maths behind the dashboard charts (NUXT_INTEGRATION.md §12.3).
//
// Every chart in this package is plain SVG — no charting dependency, nothing to
// keep in sync with a major version, and nothing that ships 200 KB to draw six
// bars. What a charting library actually gives you is this file: scales, a smooth
// path, and arc geometry. It is small, so it lives here and is shared by all four
// chart components rather than re-derived per component and drifting.
//
// Everything below works in a 0..100 × 0..100 viewBox stretched to the container
// with `preserveAspectRatio="none"`, so a chart fills whatever grid cell it landed
// in. Strokes stay round because the components set `vector-effect:
// non-scaling-stroke`; anything that must NOT stretch (a dot, a tooltip) is an HTML
// element positioned in percentages instead.

import type { ChartSeries, ChartSlice } from "../types/DynamicDashboard";

/** The same hex rule `backgroundStyle()` and `brandTheme` use. */
const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/**
 * A validated hex, or null.
 *
 * Series and slice colours come from a JSON payload and land in a `fill`/`stroke`
 * attribute, so they are validated rather than trusted — the same rule as every
 * other colour sink in the package (see CLAUDE.md).
 */
export function chartColor(value: unknown): string | null {
	return typeof value === "string" && HEX_COLOR.test(value) ? value : null;
}

/**
 * The fallback series palette, in assignment order.
 *
 * The first two are the brand (`--dui-color-primary*`), so a single-series chart
 * — the common case — is branded without the backend saying anything. The rest are
 * fixed hues, because a palette derived from one brand colour produces neighbours
 * that are indistinguishable at the width of a bar.
 *
 * `var()` is fine in an SVG `fill`/`stroke`, and it is what makes these follow the
 * platform theme AND the light/dark switch without the component re-reading either.
 */
export const CHART_PALETTE = [
	"var(--color-primary, #4f46e5)",
	"var(--color-primary-light, #818cf8)",
	"#f59e0b",
	"#10b981",
	"#ef4444",
	"#8b5cf6",
	"#06b6d4",
	"#ec4899",
	"#84cc16",
	"#f97316",
] as const;

/** The colour for the series/slice at `index`: its own if valid, else the palette. */
export function colorAt(own: unknown, index: number): string {
	return chartColor(own) ?? CHART_PALETTE[index % CHART_PALETTE.length];
}

/**
 * Series padded/truncated to `length`, so every one is positional against the
 * same labels.
 *
 * Both directions are SILENT on purpose. A series shorter than the labels is the
 * normal state of a current-month bucket, and a longer one usually means the
 * labels were trimmed for display — neither is worth blanking a chart over, and a
 * padded `null` draws as a gap, which is the honest rendering of "no data yet".
 */
export function alignSeries(series: ChartSeries[], length: number): ChartSeries[] {
	return series.map((s) => {
		const data = Array.isArray(s.data) ? s.data : [];
		if (data.length === length) return s;
		return {
			...s,
			data:
				data.length > length
					? data.slice(0, length)
					: [...data, ...Array<null>(length - data.length).fill(null)],
		};
	});
}

export interface ValueBounds {
	min: number;
	max: number;
}

/**
 * The y-axis range for a set of series.
 *
 * The baseline is pinned to 0 whenever the data is non-negative, which is almost
 * always. Scaling to the data's own minimum instead is what makes a chart of
 * 1000→1010 look like a tenfold climb — technically a correct plot and a false
 * impression, so the honest default is the one that costs a little vertical range.
 * A series that genuinely goes negative gets its real minimum, since pinning to 0
 * there would push the line off the bottom of the box.
 */
export function valueBounds(series: ChartSeries[], stacked = false): ValueBounds {
	const totals: number[] = [];

	if (stacked) {
		const length = Math.max(0, ...series.map((s) => s.data.length));
		for (let i = 0; i < length; i++) {
			let positive = 0;
			let negative = 0;
			for (const s of series) {
				const v = Number(s.data[i] ?? 0);
				if (!Number.isFinite(v)) continue;
				if (v >= 0) positive += v;
				else negative += v;
			}
			totals.push(positive, negative);
		}
	} else {
		for (const s of series) {
			for (const raw of s.data) {
				const v = Number(raw);
				if (raw != null && Number.isFinite(v)) totals.push(v);
			}
		}
	}

	if (!totals.length) return { min: 0, max: 1 };

	const max = Math.max(...totals);
	const min = Math.min(...totals);

	return {
		min: min < 0 ? min : 0,
		// A flat all-zero series still needs a non-zero span, or every point lands
		// on the same coordinate and the divide below produces NaN.
		max: max > 0 ? max : Math.abs(min) || 1,
	};
}

/** A point in the 0..100 viewBox, plus the datum it came from. */
export interface PlotPoint {
	x: number;
	y: number;
	value: number | null;
	index: number;
}

/**
 * Series values → viewBox coordinates.
 *
 * The plot is inset to 6..94 vertically: a point exactly on the top edge has its
 * dot and its stroke clipped in half, and a tooltip anchored there opens off the
 * chart. The 6 units are cheaper than either.
 */
export function plotPoints(
	data: (number | null)[],
	bounds: ValueBounds,
	count = data.length,
): PlotPoint[] {
	const span = bounds.max - bounds.min || 1;

	return data.map((raw, index) => {
		const value = raw == null || !Number.isFinite(Number(raw)) ? null : Number(raw);
		return {
			x: count <= 1 ? 50 : (index / (count - 1)) * 100,
			y: value == null ? 94 : 94 - ((value - bounds.min) / span) * 88,
			value,
			index,
		};
	});
}

/**
 * A smooth line through every point — Catmull-Rom control points expressed as
 * cubic béziers.
 *
 * A `null` BREAKS the path rather than being interpolated across: a line drawn
 * straight through a missing month invents data, and a gap is what the reader
 * needs to see. That is why this walks runs of consecutive non-null points instead
 * of emitting one continuous `C` chain.
 */
export function smoothPath(points: PlotPoint[]): string {
	const runs: PlotPoint[][] = [];
	let run: PlotPoint[] = [];

	for (const p of points) {
		if (p.value == null) {
			if (run.length) runs.push(run);
			run = [];
		} else {
			run.push(p);
		}
	}
	if (run.length) runs.push(run);

	const parts: string[] = [];

	for (const segment of runs) {
		if (segment.length === 1) {
			// A lone point between two gaps still has to appear, and a zero-length
			// path with a round linecap is how you draw a dot in path syntax.
			parts.push(`M ${segment[0].x} ${segment[0].y} L ${segment[0].x} ${segment[0].y}`);
			continue;
		}

		parts.push(`M ${segment[0].x} ${segment[0].y}`);

		for (let i = 0; i < segment.length - 1; i++) {
			const p0 = segment[i - 1] ?? segment[i];
			const p1 = segment[i];
			const p2 = segment[i + 1];
			const p3 = segment[i + 2] ?? p2;
			parts.push(
				`C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6},` +
					` ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6},` +
					` ${p2.x} ${p2.y}`,
			);
		}
	}

	return parts.join(" ");
}

/**
 * The same line closed down to the baseline, for an area fill.
 *
 * Only the FIRST run is filled when the data has gaps. Closing each run separately
 * would paint several disconnected wedges that read as separate datasets, and
 * closing across a gap would fill under data that does not exist — so a gappy
 * series gets its line and no fill, which is the one reading that is not wrong.
 */
export function areaPath(points: PlotPoint[]): string {
	const present = points.filter((p) => p.value != null);
	if (present.length < 2) return "";
	if (present.length !== points.length) return "";

	return `${smoothPath(points)} L ${present[present.length - 1].x} 100 L ${present[0].x} 100 Z`;
}

/** A slice with its computed geometry, ready for a `stroke-dasharray` ring. */
export interface ArcSlice extends ChartSlice {
	index: number;
	fraction: number;
	color: string;
	dashArray: string;
	dashOffset: number;
}

/**
 * Donut / pie geometry via the `stroke-dasharray` technique: one full circle per
 * slice, its stroke dashed to exactly the slice's share and offset past the ones
 * before it. Costs one `<circle>` per slice and no arc-path trigonometry at all.
 */
export function arcSlices(slices: ChartSlice[], radius: number): ArcSlice[] {
	const circumference = 2 * Math.PI * radius;
	const total = slices.reduce((sum, s) => sum + (Number(s.value) || 0), 0);
	let start = 0;

	return slices.map((slice, index) => {
		const value = Number(slice.value) || 0;
		const fraction = total ? value / total : 0;
		const length = fraction * circumference;
		const arc: ArcSlice = {
			...slice,
			index,
			fraction,
			color: colorAt(slice.color, index),
			dashArray: `${length} ${circumference - length}`,
			dashOffset: -start,
		};
		start += length;
		return arc;
	});
}

/**
 * `1234.5` → `"1,234.5"`, honouring the active locale when the environment has
 * one.
 *
 * A dashboard renders during SSR, where `Intl` is present but the request's locale
 * is not something core/ can reach (nothing here may touch `#app`), so this takes
 * the locale as an argument and the components pass what the DI layer gave them.
 */
export function formatValue(
	value: number | string | null | undefined,
	options: { prefix?: string; suffix?: string; locale?: string } = {},
): string {
	if (value == null) return "—";

	const body =
		typeof value === "number" && Number.isFinite(value)
			? value.toLocaleString(options.locale || undefined, { maximumFractionDigits: 2 })
			: String(value);

	return `${options.prefix ?? ""}${body}${options.suffix ?? ""}`;
}
