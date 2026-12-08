import { ApiError } from "./api-client";

export function chatErrorMessage(
  error: unknown,
  fallback = "We couldn’t complete that action. Please try again.",
): string {
  // Only API validation/access errors are intended for display. Browser,
  // transport and server failures can contain technical or internal details.
  if (
    error instanceof ApiError &&
    error.statusCode >= 400 &&
    error.statusCode < 500 &&
    error.message.trim()
  ) {
    return error.message;
  }
  return fallback;
}
