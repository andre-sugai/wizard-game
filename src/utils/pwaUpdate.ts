type UpdateListener = (available: boolean) => void;

const UPDATE_THROTTLE_MS = 5 * 60 * 1000;

let waitingWorker: ServiceWorker | null = null;
let updateAvailable = false;
let initialized = false;
let reloading = false;
let lastUpdateCheckAt = 0;

const listeners = new Set<UpdateListener>();

function notifyListeners(): void {
  for (const listener of listeners) {
    listener(updateAvailable);
  }
}

function markUpdateReady(worker: ServiceWorker | null): void {
  waitingWorker = worker;
  updateAvailable = true;
  notifyListeners();
}

export function subscribeToPwaUpdate(listener: UpdateListener): () => void {
  listeners.add(listener);
  listener(updateAvailable);
  return () => {
    listeners.delete(listener);
  };
}

export function applyPwaUpdate(): void {
  if (!waitingWorker) {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
    return;
  }
  waitingWorker.postMessage({ type: 'SKIP_WAITING' });
}

export function initPwaUpdater(): void {
  if (initialized) return;
  if (!import.meta.env.PROD) return;
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  initialized = true;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        if (registration.waiting) {
          markUpdateReady(registration.waiting);
        }

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              markUpdateReady(installing);
            }
          });
        });

        lastUpdateCheckAt = Date.now();
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) return;
          const now = Date.now();
          if (now - lastUpdateCheckAt < UPDATE_THROTTLE_MS) return;
          lastUpdateCheckAt = now;
          void registration.update().catch(() => {});
        });
      })
      .catch(() => {});
  });
}
