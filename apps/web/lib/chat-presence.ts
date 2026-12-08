import type { ChatAvailability, ChatPresence } from "@repo/types/chat";
import { apiClient } from "./api-client";

export const chatAvailabilityLabels: Record<ChatAvailability, string> = {
  AUTO: "Automatic",
  AWAY: "Away",
  BUSY: "Busy",
  FOCUS: "Focusing",
};

export function chatPresenceLabel(presence: ChatPresence) {
  if (presence.online === null) return "Status unavailable";
  if (presence.online === false) return "Offline";
  if (presence.availability !== "AUTO") {
    return chatAvailabilityLabels[presence.availability];
  }
  return presence.idle ? "Away" : "Available";
}

export function chatWorkspacePath(workspace: string) {
  return "/workspaces/" + encodeURIComponent(workspace) + "/chat";
}

export function fetchChatPresence(
  workspace: string,
  ids: string[],
  signal: AbortSignal,
) {
  const query = new URLSearchParams({ ids: ids.join(",") });
  return apiClient<ChatPresence[]>(
    chatWorkspacePath(workspace) + "/presence?" + query,
    { signal, reportConnectivity: false, skipDedup: true },
  );
}
