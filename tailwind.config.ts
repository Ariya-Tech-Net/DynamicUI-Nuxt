import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
import type { Config } from "tailwindcss";

/**
 * Tailwind config for the @ariyatech/dynamic-ui layer.
 *
 * @nuxtjs/tailwindcss discovers a `tailwind.config.ts` in EVERY Nuxt layer and
 * deep-merges them, host last. So a consuming app inherits the `primary` scale,
 * the safelist and the content globs below just by extending this layer — it only
 * declares its own brand colours.
 *
 * Everything the library renders is themed off `primary`, whose channels come from
 * the `--c-primary*` CSS variables set in assets/css/_theme.css (RGB triplets, so
 * Tailwind's `/<alpha>` opacity modifiers keep working).
 */

// Tailwind resolves `content` globs with fast-glob, which treats `\` as an escape
// character — so POSIX-ify the absolute path. Absolute (not relative) because these
// globs are merged into the host's config and would otherwise resolve against the
// host's rootDir rather than this layer's.
const layerDir = dirname(fileURLToPath(import.meta.url)).replace(/\\/g, "/");

export default <Config>{
  content: [
    `${layerDir}/app/**/*.{js,ts,vue}`,
    `${layerDir}/core/**/*.{js,ts,vue}`,
  ],

  darkMode: "class",

  // Class names the library builds at runtime from API-supplied schema values
  // (badge palettes, icon colours) and that Tailwind's static scan cannot see.
  //
  // The action colours below are the PHP package's `TailwindClasses` enum, listed
  // twice: plain for light mode, and `dark:`-prefixed for the second colour an
  // action may carry (`darkTailwindClasses`, §3.1). A value outside this list
  // silently does nothing — the CSS for it was never generated — so the two halves
  // must be kept in step with the enum.
  safelist: [
    // Action colours (§3.3): the PHP `TailwindClasses` enum, which exists only
    // inside an API response — Tailwind's scanner can never see it. Patterns rather
    // than a literal list so a value added to the enum later works without a
    // matching change here, and `variants: ["dark"]` generates the `dark:` twin that
    // `darkTailwindClasses` needs.
    {
      pattern: /^(?:text|fill)-(?:gray|slate|red|orange|amber|yellow|green|emerald|teal|sky|blue|indigo|violet|purple|pink|rose|primary)-(?:50|100|200|300|400|500|600|700|800|900)$/,
      variants: ["dark"],
    },
    { pattern: /^(?:text|fill)-(?:primary|white|black)$/, variants: ["dark"] },

    "text-green-500",
    "text-red-500",
    "text-blue-500",
    "text-yellow-500",
    "text-sky-500",
    "text-primary-500",
    "text-primary-700",
    "text-primary-800",
    "text-primary-900",
    "bg-primary",
    "bg-primary-light",
    "bg-primary-dark",
    "text-primary",
    "text-primary-light",
    "text-primary-dark",
    "border-primary",
    "border-primary-light",
    "border-primary-dark",
    "bg-secondary",
    "text-secondary",
    "border-secondary",
    "bg-blue-500/50",
    "bg-green-500/50",
    "bg-yellow-500/50",
    "bg-purple-500/50",
  ],

  theme: {
    extend: {
      colors: {
        // DEFAULT/light/dark are driven by CSS vars so _theme.css can serve a
        // darker, legible tone in light mode and the luminous brand tone in dark
        // mode without redefining a single utility class.
        primary: {
          DEFAULT: "rgb(var(--c-primary) / <alpha-value>)",
          light: "rgb(var(--c-primary-light) / <alpha-value>)",
          dark: "rgb(var(--c-primary-dark) / <alpha-value>)",
          50: "#FBF4E1",
          100: "#F6E7BD",
          200: "#F0D68C",
          300: "#ECC868",
          400: "#E8BE54",
          500: "#E5B84A",
          600: "#D3A436",
          700: "#BE9130",
          800: "#957024",
          900: "#75581C",
        },
        // The accent, same mechanism. No numeric ramp: a secondary colour is
        // used as one tone, and inventing nine shades of it would be nine more
        // literals to keep in step with a palette the server owns.
        //
        // `--c-secondary` falls back to `--c-primary` in _theme.css, so
        // `bg-secondary` on an app that never set one is simply the brand rather
        // than an arbitrary second hue.
        secondary: {
          DEFAULT: "rgb(var(--c-secondary) / <alpha-value>)",
        },
      },
      animation: {
        "fade-in": "fadeIn 0.5s ease-in-out",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
      },
    },
  },

  // DuiSidebar leans on logical properties (ms-auto, border-e, start-0,
  // rtl:translate-x-full) so the panel shell mirrors correctly for Arabic.
  plugins: [require("@jd1378/tailwindcss-rtl")],
};
