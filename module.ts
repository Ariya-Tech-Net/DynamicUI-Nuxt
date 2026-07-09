import { addComponentsDir, addImportsDir, createResolver, defineNuxtModule } from "@nuxt/kit";

/**
 * Registers the layer's Nuxt-tier auto-imports.
 *
 * Why a module instead of relying on Nuxt's layer scanning: a host that declares
 * its own `components: { dirs: [...] }` or `imports: { dirs: [...] }` replaces the
 * defaults, which can shadow a layer's `app/components` and `app/composables`.
 * `addComponentsDir` / `addImportsDir` append to the registry unconditionally, so
 * `<DuiSidebar>` and `useDark()` are available no matter how the host configures
 * itself. (Nuxt de-duplicates by file path, so a host that *doesn't* override
 * still ends up with exactly one registration.)
 *
 * Plugins (app/plugins) and layouts (app/layouts) are left to Nuxt's normal layer
 * scanning — nothing a host sets can shadow those.
 */
export default defineNuxtModule({
  meta: {
    name: "@ariyatech/dynamic-ui",
    configKey: "dynamicUi",
  },

  setup() {
    const { resolve } = createResolver(import.meta.url);

    // `pathPrefix: false` keeps the filename as the component name, so nested
    // folders never leak into it. The `Dui` prefix is baked into the filenames
    // rather than applied here, so a grep for `DuiSidebar` finds the file.
    addComponentsDir({
      path: resolve("./app/components"),
      pathPrefix: false,
      global: false,
    });

    addImportsDir(resolve("./app/composables"));
  },
});
