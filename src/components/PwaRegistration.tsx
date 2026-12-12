import { useEffect } from "react";
import { toast } from "sonner";

export const pwaEnabled = import.meta.env.VITE_STOCKBEAR_PWA === "true";

export function PwaRegistration() {
  useEffect(() => {
    if (!pwaEnabled || !import.meta.env.PROD || !window.isSecureContext || !("serviceWorker" in navigator)) return;
    const workers = navigator.serviceWorker;
    let disposed = false;
    let reloadOnChange = false;
    let cleanupRegistration: (() => void) | undefined;

    function onControllerChange() {
      if (reloadOnChange) window.location.reload();
    }

    workers.addEventListener("controllerchange", onControllerChange);
    void workers.register("/pwa-worker.js", { updateViaCache: "none" }).then((registration) => {
      if (disposed) return;

      function notifyUpdate() {
        if (!registration.waiting || !workers.controller) return;
        toast("Stockbear güncellemesi hazır", {
          id: "pwa-update",
          duration: Infinity,
          action: {
            label: "Yenile",
            onClick: () => {
              const waiting = registration.waiting;
              if (!waiting) {
                window.location.reload();
                return;
              }
              reloadOnChange = true;
              waiting.postMessage("activate-update");
            },
          },
        });
      }

      let installing: ServiceWorker | null = null;
      function watchInstalling() {
        installing?.removeEventListener("statechange", notifyUpdate);
        installing = registration.installing;
        installing?.addEventListener("statechange", notifyUpdate);
      }

      registration.addEventListener("updatefound", watchInstalling);
      watchInstalling();
      notifyUpdate();
      cleanupRegistration = () => {
        registration.removeEventListener("updatefound", watchInstalling);
        installing?.removeEventListener("statechange", notifyUpdate);
      };
    }).catch(() => {
      // The online app can still work when installation is unavailable.
    });

    return () => {
      disposed = true;
      workers.removeEventListener("controllerchange", onControllerChange);
      cleanupRegistration?.();
    };
  }, []);

  return null;
}
