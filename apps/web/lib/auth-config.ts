// NEXT_PUBLIC values are embedded in the frontend build; restart after changing them.
export const googleAuthEnabled =
  process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true";

export const githubAuthEnabled =
  process.env.NEXT_PUBLIC_GITHUB_AUTH_ENABLED === "true";
export const socialAuthEnabled = googleAuthEnabled || githubAuthEnabled;

const apiBaseUrl =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1";

export function getGoogleAuthUrl(intent: "login" | "signup"): string | null {
  if (!googleAuthEnabled) return null;
  return `${apiBaseUrl.replace(/\/$/, "")}/auth/google?intent=${intent}`;
}

export function getGithubAuthUrl(intent: "login" | "signup"): string | null {
  if (!githubAuthEnabled) return null;
  return `${apiBaseUrl.replace(/\/$/, "")}/auth/github?intent=${intent}`;
}

const authErrors: Record<string, string> = {
  google_disabled:
    "Google sign-in is currently unavailable. Please use your email and password.",
  google_cancelled:
    "Google sign-in was cancelled. You can try again whenever you’re ready.",
  google_failed: "We couldn’t complete Google sign-in. Please try again.",
  google_account_exists:
    "An account with this email already exists. Please sign in with your password.",
  google_signup_required:
    "Create your WorkSphere account with Google first, then sign in.",
  github_disabled:
    "GitHub sign-in is currently unavailable. Please use your email and password.",
  github_cancelled:
    "GitHub sign-in was cancelled. You can try again when you're ready.",
  github_failed: "We couldn't complete GitHub sign-in. Please try again.",
  github_account_exists:
    "An account with this email already exists. Please sign in using your existing method.",
  github_signup_required:
    "Create your WorkSphere account with GitHub first, then sign in.",
  account_inactive:
    "This account is inactive. Please contact your workspace administrator.",
};

export function getAuthErrorMessage(code?: string): string | undefined {
  return code && Object.hasOwn(authErrors, code) ? authErrors[code] : undefined;
}
