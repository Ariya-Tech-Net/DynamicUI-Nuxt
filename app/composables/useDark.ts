import { useCookie, useState } from "#app";

/**
 * App-wide dark-mode state. Backed by a reactive `useState` (so a toggle anywhere
 * — e.g. <DuiDarkModeToggle> in the sidebar — instantly updates every consumer)
 * and persisted to the `theme` cookie, so the choice survives reloads and is
 * readable during SSR: no flash of the wrong colour scheme.
 *
 * The host owns the <html> class. Read `isDark` from its root component:
 *
 *     const { isDark } = useDark()
 *     useHead({ htmlAttrs: { class: computed(() => (isDark.value ? "dark" : "")) } })
 *
 * The library's Tailwind config sets `darkMode: "class"`, so that one line is what
 * makes every `dark:` utility in the panel work.
 */
export const useDark = () => {
  const cookie = useCookie<string>("theme", {
    path: "/",
    sameSite: "lax",
    default: () => "light",
  });
  const isDark = useState<boolean>("isDark", () => cookie.value === "dark");

  const toggle = () => {
    isDark.value = !isDark.value;
    cookie.value = isDark.value ? "dark" : "light";
  };

  const set = (dark: boolean) => {
    isDark.value = dark;
    cookie.value = dark ? "dark" : "light";
  };

  return { isDark, toggle, set };
};
