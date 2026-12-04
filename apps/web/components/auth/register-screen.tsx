"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "worksphere-ui/button";
import { Input } from "worksphere-ui/input";
import { AuthBranding } from "./auth-branding";
import { AuthRouteLink } from "./auth-route-link";
import { GoogleAuthButton } from "./google-auth-button";
import { GithubAuthButton } from "./github-auth-button";
import { useAuth } from "../../hooks/use-auth";
import { socialAuthEnabled } from "../../lib/auth-config";
import { useOAuthFeedback } from "./oauth-feedback-provider";

type RegisterErrors = Partial<
  Record<"name" | "email" | "password" | "confirmPassword" | "general", string>
>;

export function RegisterScreen({
  authError,
  initialEmail = "",
}: {
  authError?: string;
  initialEmail?: string;
}) {
  const { register } = useAuth();
  const { googleUnavailable, githubUnavailable } = useOAuthFeedback(authError);
  const [name, setName] = useState("");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const clearError = (field: keyof RegisterErrors) =>
    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
      general: undefined,
    }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const nextErrors: RegisterErrors = {};
    if (name.trim().length < 2 || name.trim().length > 80)
      nextErrors.name = "Enter your name using 2–80 characters.";
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      email.trim().length > 254
    )
      nextErrors.email = "Enter a valid email address.";
    if (password.length < 12 || password.length > 128)
      nextErrors.password = "Use 12–128 characters for your password.";
    if (confirmPassword !== password || !confirmPassword)
      nextErrors.confirmPassword = "Your passwords don’t match.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    try {
      await register(name.trim(), email.trim(), password);
    } catch (error: unknown) {
      setErrors({
        general:
          error instanceof Error
            ? error.message
            : "We couldn’t create your account. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="register-page" data-auth-screen="/register">
      <header className="register-header">
        <AuthBranding />
      </header>
      <main className="register-stage">
        <section
          className="register-form-column origin-top"
          data-auth-surface
          aria-labelledby="register-title"
        >
          <p className="register-eyebrow">Welcome to WorkSphere</p>
          <h1 id="register-title">
            A fresh start.
            <br />A shared space.
          </h1>
          <p className="register-intro">
            Create your account and bring your team’s work together.
          </p>
          {socialAuthEnabled && (
            <>
              <div className="mt-6 grid gap-2.5 [&_.google-auth-button]:mt-0!">
                <GoogleAuthButton
                  intent="signup"
                  unavailable={googleUnavailable}
                />
                <GithubAuthButton
                  intent="signup"
                  unavailable={githubUnavailable}
                />
              </div>
              <div className="register-divider">
                <span>or create an account with email</span>
              </div>
            </>
          )}
          {errors.general && (
            <p role="alert" className="auth-form-notice">
              {errors.general}
            </p>
          )}

          <form
            className="register-form"
            onSubmit={handleSubmit}
            noValidate
            aria-busy={submitting}
          >
            <div className="register-field">
              <label htmlFor="register-name">Full name</label>
              <Input
                id="register-name"
                autoComplete="name"
                placeholder="Your full name"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  clearError("name");
                }}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={
                  errors.name ? "register-name-error" : undefined
                }
              />
              {errors.name && (
                <p
                  id="register-name-error"
                  className="register-field-error"
                  role="alert"
                >
                  {errors.name}
                </p>
              )}
            </div>
            <div className="register-field">
              <label htmlFor="register-email">Work email</label>
              <Input
                id="register-email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                required
                maxLength={254}
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  clearError("email");
                }}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={
                  errors.email ? "register-email-error" : undefined
                }
              />
              {errors.email && (
                <p
                  id="register-email-error"
                  className="register-field-error"
                  role="alert"
                >
                  {errors.email}
                </p>
              )}
            </div>
            <div className="register-field">
              <label htmlFor="register-password">Password</label>
              <div className="register-password-shell">
                <Input
                  id="register-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="At least 12 characters"
                  required
                  minLength={12}
                  maxLength={128}
                  className="pr-12"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    clearError("password");
                  }}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={
                    errors.password
                      ? "register-password-error register-password-hint"
                      : "register-password-hint"
                  }
                />
                <Button
                  variant="unstyled"
                  className="register-password-toggle"
                  onClick={() => setShowPassword((previous) => !previous)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOff size={17} aria-hidden="true" />
                  ) : (
                    <Eye size={17} aria-hidden="true" />
                  )}
                </Button>
              </div>
              <p
                id="register-password-hint"
                className="register-password-hint"
                data-valid={password.length >= 12 && password.length <= 128}
              >
                <Check size={12} aria-hidden="true" />
                12–128 characters. A longer phrase works well.
              </p>
              {errors.password && (
                <p
                  id="register-password-error"
                  className="register-field-error"
                  role="alert"
                >
                  {errors.password}
                </p>
              )}
            </div>
            <div className="register-field">
              <label htmlFor="register-confirm-password">
                Confirm password
              </label>
              <Input
                id="register-confirm-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Enter your password again"
                required
                maxLength={128}
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  clearError("confirmPassword");
                }}
                aria-invalid={Boolean(errors.confirmPassword)}
                aria-describedby={
                  errors.confirmPassword ? "register-confirm-error" : undefined
                }
              />
              {errors.confirmPassword && (
                <p
                  id="register-confirm-error"
                  className="register-field-error"
                  role="alert"
                >
                  {errors.confirmPassword}
                </p>
              )}
            </div>
            <Button
              type="submit"
              className="register-submit"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2
                    size={17}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                  Creating your account…
                </>
              ) : (
                <>
                  Create account
                  <ArrowRight size={17} aria-hidden="true" />
                </>
              )}
            </Button>
          </form>
          <p className="register-signin">
            Already have an account?{" "}
            <AuthRouteLink href="/login">Sign in</AuthRouteLink>
          </p>
        </section>

        <aside
          className="register-story"
          data-auth-copy
          aria-label="Work better together"
        >
          <span className="register-story-kicker">
            Made for the way teams work
          </span>
          <div className="register-connection" aria-hidden="true">
            <span className="register-node register-node-projects">
              Projects
            </span>
            <span className="register-node register-node-team">Your team</span>
            <span className="register-node register-node-conversations">
              Conversations
            </span>
            <span className="register-node register-node-files">Files</span>
          </div>
          <div className="register-story-copy">
            <h2>
              Good work starts
              <br />
              with <span>together.</span>
            </h2>
            <p>
              A little more clarity. A lot less switching.
              <br />
              One place to move your next idea forward.
            </p>
          </div>
          <span className="register-story-footer">
            Your projects. Your people. Your space.
          </span>
        </aside>
      </main>
    </div>
  );
}
