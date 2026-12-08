import { useCallback, useEffect, useRef } from "react";

const PULSE_MS = 2000;
const IDLE_MS = 3000;

export function useComposerTyping(emit: (active: boolean) => boolean) {
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPulse = useRef<number | null>(null);

  const stop = useCallback(() => {
    if (idle.current !== null) clearTimeout(idle.current);
    if (lastPulse.current !== null) emit(false);
    idle.current = null;
    lastPulse.current = null;
  }, [emit]);

  useEffect(() => {
    window.addEventListener("pagehide", stop);
    document.addEventListener("visibilitychange", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      document.removeEventListener("visibilitychange", stop);
      stop();
    };
  }, [stop]);

  function change(value: string) {
    if (!value.trim()) {
      stop();
      return;
    }
    const now = performance.now();
    if (
      (lastPulse.current === null || now - lastPulse.current >= PULSE_MS) &&
      emit(true)
    ) {
      lastPulse.current = now;
    }
    if (idle.current !== null) clearTimeout(idle.current);
    idle.current = setTimeout(stop, IDLE_MS);
  }

  return { change, stop };
}
