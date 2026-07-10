import { ref } from "vue";

// Shared PWA-install state. The browser fires `beforeinstallprompt` once, early
// (often before the install page mounts), so a startup plugin stashes the event
// here and the install page triggers it on demand. The host wires the startup
// listener (e.g. a Nuxt client plugin) that assigns `deferredInstallPrompt`.
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export const deferredInstallPrompt = ref<BeforeInstallPromptEvent | null>(null);
export const isAppInstalled = ref(false);

// True when the app is running as an installed PWA (standalone display mode, or
// iOS Safari's legacy `navigator.standalone`).
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches === true ||
    (window.navigator as any).standalone === true
  );
}

// iOS has no install prompt — the user must use Share → Add to Home Screen, so
// the install page shows manual steps instead of a button.
export function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    // iPadOS reports as Mac; detect via touch support.
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}
