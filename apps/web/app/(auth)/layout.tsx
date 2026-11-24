import type { ReactNode } from "react";
import { AuthExperience } from "../../components/auth/auth-experience";
import { OAuthFeedbackProvider } from "../../components/auth/oauth-feedback-provider";

export default function AuthenticationLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <OAuthFeedbackProvider>
      <AuthExperience>{children}</AuthExperience>
    </OAuthFeedbackProvider>
  );
}
