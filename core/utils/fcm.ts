import { ref, computed } from "vue";

// Client-side FCM state + helpers. Firebase is imported dynamically so it never
// loads on the server or when FCM is unconfigured. Framework-agnostic: pass the
// host's Firebase web config (apiKey, projectId, vapidKey, …) into each call.
export interface AppNotification {
  id: string;
  title: string;
  body: string;
  data?: Record<string, any>;
  receivedAt: number;
  read: boolean;
}

export const notifications = ref<AppNotification[]>([]);
export const fcmToken = ref<string>("");
export const fcmPermission = ref<NotificationPermission | "unsupported">("default");
export const unreadCount = computed(
  () => notifications.value.filter((n) => !n.read).length,
);

let seq = 0;
export const addNotification = (n: Partial<AppNotification>) => {
  notifications.value.unshift({
    id: `${Date.now()}-${seq++}`,
    title: n.title || "",
    body: n.body || "",
    data: n.data,
    receivedAt: Date.now(),
    read: false,
  });
};
export const markAllRead = () => notifications.value.forEach((n) => (n.read = true));

let messaging: any = null;

// Register the FCM service worker on its OWN push scope and wait until it is
// ACTIVE before returning it. This is the crux of the "token not set on the
// first login in Chrome" bug:
//  1. getToken() internally calls pushManager.subscribe(), which REQUIRES an
//     activated service worker. A freshly-registered SW is still "installing"
//     on the very first call, so subscribe() throws "no active Service Worker"
//     and the token comes back empty — only working on a later attempt once the
//     worker happens to be active.
//  2. Registering at the default "/" scope clobbers the PWA app-shell worker
//     (public/sw.js, also scoped "/"). A dedicated scope lets them coexist —
//     this is the same scope Firebase uses when it auto-registers.
//
// The worker file (/firebase-messaging-sw.js) must be served by the host app as
// JS with HTTP 200 — it is not shipped by this library.
let swRegPromise: Promise<ServiceWorkerRegistration | undefined> | null = null;

export function registerFcmSw(): Promise<ServiceWorkerRegistration | undefined> {
  // Cache the registration so the eager startup call and the sign-in call share
  // ONE active worker — in the browser and the installed PWA alike — instead of
  // each racing its own fresh registration.
  if (swRegPromise) return swRegPromise;
  swRegPromise = (async () => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return undefined;
    }
    try {
      const reg = await navigator.serviceWorker.register(
        "/firebase-messaging-sw.js",
        { scope: "/firebase-cloud-messaging-push-scope" },
      );
      await swActivated(reg);
      return reg;
    } catch (e) {
      console.error(
        "[fcm] could not register /firebase-messaging-sw.js — is it served as JS (HTTP 200)? Static deploys have no server routes.",
        e,
      );
      swRegPromise = null; // let a later call retry
      return undefined;
    }
  })();
  return swRegPromise;
}

/** Resolve once the registration has an activated worker. Falls back after a
 * short timeout so a stuck install never blocks sign-in indefinitely. */
function swActivated(reg: ServiceWorkerRegistration): Promise<void> {
  if (reg.active) return Promise.resolve();
  const sw = reg.installing || reg.waiting;
  if (!sw) return Promise.resolve();
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      sw.removeEventListener("statechange", onChange);
      resolve();
    };
    const onChange = () => {
      if (sw.state === "activated") finish();
    };
    const timer = setTimeout(finish, 10000);
    sw.addEventListener("statechange", onChange);
    if (sw.state === "activated") finish(); // may have advanced before we listened
  });
}

async function resolveMessaging(cfg: any) {
  if (messaging) return messaging;
  if (!cfg?.apiKey || typeof window === "undefined") return null;
  try {
    const { initializeApp, getApps } = await import("firebase/app");
    const { getMessaging, isSupported } = await import("firebase/messaging");
    if (!(await isSupported())) {
      fcmPermission.value = "unsupported";
      return null;
    }
    const app = getApps().length
      ? getApps()[0]
      : initializeApp({
          apiKey: cfg.apiKey,
          authDomain: cfg.authDomain,
          projectId: cfg.projectId,
          messagingSenderId: cfg.messagingSenderId,
          appId: cfg.appId,
        });
    messaging = getMessaging(app);
    return messaging;
  } catch (e) {
    console.error("[fcm] init failed", e);
    return null;
  }
}

/** Wire up foreground messages → in-app list (+ optional toast). Call once. */
export async function initFcmForeground(
  cfg: any,
  notify?: (title: string, body: string) => void,
) {
  if (typeof window !== "undefined" && "Notification" in window) {
    fcmPermission.value = Notification.permission;
  }
  const m = await resolveMessaging(cfg);
  if (!m) return;
  const { onMessage } = await import("firebase/messaging");
  onMessage(m, (payload: any) => {
    const n = payload.notification || payload.data || {};
    addNotification({ title: n.title, body: n.body, data: payload.data });
    notify?.(n.title || "", n.body || "");
  });
}

/** User-gesture: request permission + retrieve the device token. */
export async function enableFcm(cfg: any): Promise<string | null> {
  if (typeof window === "undefined" || !("Notification" in window)) return null;
  // Ask for permission FIRST, while the user-gesture activation is still live.
  // Loading Firebase before this can blow the activation window in Safari/Firefox
  // and make the prompt silently never appear.
  const permission = await Notification.requestPermission();
  fcmPermission.value = permission;
  if (permission !== "granted") {
    console.warn("[fcm] notification permission not granted:", permission);
    return null;
  }
  // getToken() throws a cryptic error with no vapidKey — check explicitly so the
  // cause is obvious instead of a silent null device token.
  if (!cfg?.vapidKey) {
    console.error(
      "[fcm] firebase.vapidKey is empty — no device token can be issued. " +
        "Set it (Firebase Console → Project settings → Cloud Messaging → Web Push certificates) and RESTART the server.",
    );
    return null;
  }
  const m = await resolveMessaging(cfg);
  if (!m) {
    console.error("[fcm] Firebase messaging unavailable (unsupported browser, or apiKey/init missing).");
    return null;
  }
  try {
    const { getToken } = await import("firebase/messaging");
    // Register the FCM worker explicitly (and wait until it is ACTIVE) so a
    // 404/HTML response surfaces a clear error here, and so getToken() never
    // races a still-installing worker → empty token on the first sign-in.
    const swReg = await registerFcmSw();
    const token = await getToken(m, {
      vapidKey: cfg.vapidKey,
      serviceWorkerRegistration: swReg,
    });
    if (!token) {
      console.error(
        "[fcm] getToken() returned an empty token — verify the vapidKey is the Web Push certificate for THIS Firebase project.",
      );
    }
    fcmToken.value = token || "";
    return token || null;
  } catch (e) {
    console.error("[fcm] getToken failed:", e);
    return null;
  }
}

/**
 * Silently return the FCM token ONLY if permission is already granted — never
 * prompts. Used by the notifications bell to keep the backend's device token
 * current on load without re-prompting.
 */
export async function getFcmTokenIfPermitted(cfg: any): Promise<string | null> {
  if (typeof window === "undefined" || !("Notification" in window)) return null;
  if (!cfg?.apiKey || Notification.permission !== "granted") return null;
  const m = await resolveMessaging(cfg);
  if (!m) return null;
  try {
    const { getToken } = await import("firebase/messaging");
    // Same active-worker guarantee as enableFcm — otherwise the bell's silent
    // re-sync races the auto-registered worker and returns an empty token.
    const swReg = await registerFcmSw();
    const token = await getToken(m, {
      vapidKey: cfg.vapidKey,
      serviceWorkerRegistration: swReg,
    });
    fcmToken.value = token || "";
    return token || null;
  } catch {
    return null;
  }
}
