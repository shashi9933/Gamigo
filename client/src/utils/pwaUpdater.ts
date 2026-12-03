import { useSyncExternalStore } from "react";

let updateReady = false;
let midMatch = false;
let reloading = false;
const listeners = new Set<() => void>();

function notify(): void {
  for (const l of listeners) l();
}

function triggerReload(): void {
  if (reloading || typeof window === "undefined") return;
  reloading = true;
  window.location.reload();
}

export function setPwaMidMatch(active: boolean): void {
  midMatch = active;
  if (!active && updateReady) {
    triggerReload();
  }
}

export function applyAppUpdate(): void {
  triggerReload();
}

export function useAppUpdateReady(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => updateReady,
    () => false
  );
}

/**
 * Keeps open browsers and installed PWAs synced to the latest deployed build.
 * Checks for an updated Service Worker on focus, visibility change, and every 45s.
 * Auto-reloads immediately when not mid-game; otherwise surfaces a tap-to-update prompt.
 */
export function initPwaUpdater(): void {
  if (typeof window === "undefined") return;

  // Recover seamlessly if an open tab tries to load a stale hashed chunk after a deploy
  window.addEventListener("vite:preloadError", (evt) => {
    evt.preventDefault();
    triggerReload();
  });

  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) {
    return;
  }

  let hadController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController) {
      hadController = true;
      return;
    }
    if (!midMatch) {
      triggerReload();
    } else {
      updateReady = true;
      notify();
    }
  });

  const setup = async () => {
    try {
      const reg = await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
        updateViaCache: "imports"
      });

      const checkUpdate = () => {
        if (document.visibilityState === "visible") {
          void reg.update().catch(() => {});
        }
      };

      void reg.update().catch(() => {});
      window.setInterval(checkUpdate, 5 * 60_000);
      window.addEventListener("focus", checkUpdate);
      window.addEventListener("online", checkUpdate);
      document.addEventListener("visibilitychange", checkUpdate);
    } catch {
      // Ignore unsupported SW environments
    }
  };

  if (document.readyState === "complete") {
    void setup();
  } else {
    window.addEventListener("load", () => void setup(), { once: true });
  }
}
