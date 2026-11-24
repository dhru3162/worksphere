'use client';

type Listener = (isOffline: boolean) => void;

let isServerOffline = false;
let pollingInterval: NodeJS.Timeout | null = null;
const listeners = new Set<Listener>();

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export function getServerOfflineState(): boolean {
  return isServerOffline;
}

export function subscribeServerStatus(listener: Listener): () => void {
  listeners.add(listener);
  // Emit current state immediately
  listener(isServerOffline);
  return () => {
    listeners.delete(listener);
  };
}

function notifyListeners() {
  listeners.forEach((listener) => {
    try {
      listener(isServerOffline);
    } catch (e) {
      console.error('Error in server status listener', e);
    }
  });
}

export async function checkServerHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/health`, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
      },
    });

    if (res.ok) {
      if (isServerOffline) {
        markServerOnline();
      }
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function markServerOffline(): void {
  if (isServerOffline) return;

  isServerOffline = true;
  notifyListeners();

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('worksphere:server-offline'));
  }

  // Start health polling every 3 seconds if not already running
  if (!pollingInterval) {
    pollingInterval = setInterval(async () => {
      const isHealthy = await checkServerHealth();
      if (isHealthy) {
        markServerOnline();
      }
    }, 3000);
  }
}

export function markServerOnline(): void {
  if (!isServerOffline) return;

  isServerOffline = false;
  if (pollingInterval) {
    clearInterval(pollingInterval);
    pollingInterval = null;
  }

  notifyListeners();

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('worksphere:server-online'));
  }
}
