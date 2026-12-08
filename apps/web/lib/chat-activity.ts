import type { ChatActivityConfig, ChatActivityInput } from "@repo/types/chat";
import type { Socket } from "socket.io-client";

let lastInteractionAt = Date.now();

export function trackChatActivity(socket: Socket) {
  let idleTimeoutMs = 300_000;
  let lastSentAt = 0;
  let lastReportedInteraction = -1;
  let reportedIdle = false;

  function report(force = false) {
    if (!socket.connected) return;
    const now = Date.now();
    const idleForMs = Math.max(
      0,
      Math.min(now - lastInteractionAt, 86_400_000),
    );
    const idle = idleForMs >= idleTimeoutMs;
    const changed = reportedIdle !== idle;
    const reportIntervalMs = Math.min(15_000, Math.floor(idleTimeoutMs / 3));
    if (
      !force &&
      !changed &&
      (lastReportedInteraction === lastInteractionAt ||
        now - lastSentAt < reportIntervalMs)
    )
      return;
    socket.emit("chat:activity", { idleForMs } satisfies ChatActivityInput);
    lastSentAt = now;
    lastReportedInteraction = lastInteractionAt;
    reportedIdle = idle;
  }

  function interacted() {
    if (document.visibilityState !== "visible") return;
    const now = Date.now();
    if (now - lastInteractionAt < 1000) return;
    lastInteractionAt = now;
    report();
  }

  function configured(input: ChatActivityConfig) {
    const value = input?.idleTimeoutMs;
    if (!Number.isSafeInteger(value) || value < 5000 || value > 3_600_000)
      return;
    idleTimeoutMs = value;
    report(true);
  }

  const connected = () => report(true);
  const events = [
    "keydown",
    "pointerdown",
    "pointermove",
    "touchstart",
    "wheel",
  ] as const;
  for (const event of events)
    window.addEventListener(event, interacted, { passive: true });
  window.addEventListener("focus", interacted);
  document.addEventListener("visibilitychange", interacted);
  socket.on("connect", connected);
  socket.on("chat:activity-config", configured);
  const timer = window.setInterval(report, 1000);
  report(true);

  return () => {
    window.clearInterval(timer);
    for (const event of events) window.removeEventListener(event, interacted);
    window.removeEventListener("focus", interacted);
    document.removeEventListener("visibilitychange", interacted);
    socket.off("connect", connected);
    socket.off("chat:activity-config", configured);
  };
}
