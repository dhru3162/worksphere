"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../../hooks/use-auth";
import { useAuthSyncWave } from "./auth-experience";
import { Button } from "worksphere-ui/button";
import { Input } from "worksphere-ui/input";
import { Eye, EyeOff } from "lucide-react";
import { AuthRouteLink } from "./auth-route-link";
import { GoogleAuthButton } from "./google-auth-button";
import { GithubAuthButton } from "./github-auth-button";
import { RotatingHeadline } from "./rotating-headline";
import { socialAuthEnabled } from "../../lib/auth-config";
import { useOAuthFeedback } from "./oauth-feedback-provider";

export function LoginScreen({ authError }: { authError?: string }) {
  const { login, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const { googleUnavailable, githubUnavailable } = useOAuthFeedback(authError);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isLoading, isAuthenticated, router]);
  // Form States
  const [signinEmail, setSigninEmail] = useState("");
  const [signinPassword, setSigninPassword] = useState("");
  const [showSigninPw, setShowSigninPw] = useState(false);
  const [signinErrors, setSigninErrors] = useState<{
    email?: string;
    password?: string;
    general?: string;
  }>({});
  const [isSigninLoading, setIsSigninLoading] = useState(false);

  const triggerSyncWave = useAuthSyncWave();

  // Sign In Submit
  const handleSigninSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: { email?: string; password?: string; general?: string } = {};

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!signinEmail || !emailRegex.test(signinEmail.trim())) {
      errors.email = "Please enter a valid work email.";
    }
    if (!signinPassword || signinPassword.length < 6) {
      errors.password = "Password must be at least 6 characters.";
    }

    if (Object.keys(errors).length > 0) {
      setSigninErrors(errors);
      return;
    }

    setSigninErrors({});
    setIsSigninLoading(true);

    try {
      await login(signinEmail.trim(), signinPassword);
      triggerSyncWave(true);
    } catch (err: unknown) {
      setSigninErrors({
        general:
          err instanceof Error ? err.message : "Invalid email or password.",
      });
    } finally {
      setIsSigninLoading(false);
    }
  };

  return (
    <div className="auth-root-wrapper" data-auth-screen="/login">
      <div className="app-shell">
        {/* Asymmetric 2-Column Stage */}
        <main className="workspace-stage">
          {/* =================================================================
               LEFT COLUMN: BRAND + QUIET PRODUCT INTRODUCTION
               ================================================================= */}
          <section
            className="showcase-col"
            data-auth-copy
            aria-label="WorkSphere unified workspace preview"
          >
            <Link
              href="/"
              className="brand-link"
              data-interactive
              aria-label="WorkSphere Home"
            >
              <span className="brand-mark">
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect
                    x="3"
                    y="3"
                    width="9.5"
                    height="9.5"
                    rx="2.2"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  />
                  <rect
                    x="11.5"
                    y="3"
                    width="9.5"
                    height="9.5"
                    rx="2.2"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeOpacity="0.55"
                  />
                  <rect
                    x="7.25"
                    y="11.5"
                    width="9.5"
                    height="9.5"
                    rx="2.2"
                    stroke="var(--ink)"
                    strokeWidth="1.85"
                  />
                </svg>
              </span>
              <span className="brand-name">WorkSphere</span>
            </Link>

            <div className="showcase-copy">
              <p className="showcase-eyebrow">A calmer way to work</p>
              <RotatingHeadline />
              <p className="hero-sub">
                Bring your projects, conversations, and files together. Make
                room for the work that matters.
              </p>
            </div>

            <div
              className="workspace-summary"
              aria-label="One connected workspace"
            >
              <p className="workspace-summary-heading">
                Less switching. More doing.
              </p>
              <div className="workspace-summary-row">
                <span className="summary-symbol" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="4" y="4" width="16" height="16" rx="3" />
                    <path d="M9 4v16m6-16v16" />
                  </svg>
                </span>
                <span>Projects with a clear next step</span>
              </div>
              <div className="workspace-summary-row">
                <span className="summary-symbol" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l-3 3V11.5A7.5 7.5 0 0 1 9.5 4h3a7.5 7.5 0 0 1 7.5 7.5Z" />
                    <path d="M7 10h8m-8 4h5" />
                  </svg>
                </span>
                <span>Conversations close to the work</span>
              </div>
              <div className="workspace-summary-row">
                <span className="summary-symbol" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" />
                    <path d="M14 3v6h6M8 13h8m-8 4h5" />
                  </svg>
                </span>
                <span>Shared files, always within reach</span>
              </div>
            </div>
          </section>

          {/* =================================================================
               RIGHT COLUMN: AUTHENTICATION CONSOLE CARD (420PX MAX-WIDTH)
               ================================================================= */}
          <section className="auth-col" aria-label="Workspace authentication">
            <div className="sweep-card auth-card origin-top" data-auth-surface>
              <div className="auth-view is-active">
                <h2 className="auth-title">Welcome back</h2>
                <p className="auth-subtitle">
                  Sign in to your WorkSphere workspace.
                </p>

                {socialAuthEnabled && (
                  <>
                    <div className="mt-6 grid gap-2.5 [&_.google-auth-button]:mt-0!">
                      <GoogleAuthButton
                        intent="login"
                        unavailable={googleUnavailable}
                      />
                      <GithubAuthButton
                        intent="login"
                        unavailable={githubUnavailable}
                      />
                    </div>
                    <div className="hairline-divider">
                      <span>OR CONTINUE WITH EMAIL</span>
                    </div>
                  </>
                )}

                {signinErrors.general && (
                  <div
                    role="alert"
                    style={{
                      padding: "9px 12px",
                      borderRadius: "10px",
                      background: "var(--accent-soft)",
                      border: "1px solid var(--accent)",
                      color: "var(--accent)",
                      fontSize: "12px",
                      marginBottom: "10px",
                    }}
                  >
                    {signinErrors.general}
                  </div>
                )}

                <form
                  className={`form-stack ${socialAuthEnabled ? "" : "auth-email-only"}`}
                  onSubmit={handleSigninSubmit}
                  noValidate
                  aria-busy={isSigninLoading}
                >
                  <div>
                    <div className="field-header">
                      <label htmlFor="signin-email" className="field-label">
                        Work email
                      </label>
                    </div>
                    <div className="input-shell">
                      <Input
                        variant="unstyled"
                        id="signin-email"
                        aria-invalid={Boolean(signinErrors.email)}
                        aria-describedby={
                          signinErrors.email ? "signin-email-error" : undefined
                        }
                        type="email"
                        className={`field-input ${signinErrors.email ? "is-invalid" : ""}`}
                        data-interactive
                        autoComplete="email"
                        placeholder="name@company.com"
                        value={signinEmail}
                        onChange={(e) => {
                          setSigninEmail(e.target.value);
                          setSigninErrors((prev) => ({
                            ...prev,
                            email: undefined,
                            general: undefined,
                          }));
                        }}
                      />
                    </div>
                    {signinErrors.email && (
                      <p
                        id="signin-email-error"
                        className="field-error is-visible"
                        role="alert"
                      >
                        {signinErrors.email}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="field-header">
                      <label htmlFor="signin-password" className="field-label">
                        Password
                      </label>
                      <AuthRouteLink
                        href="/forgot-password"
                        className="text-link-btn"
                        data-interactive
                      >
                        Forgot password?
                      </AuthRouteLink>
                    </div>
                    <div className="input-shell">
                      <Input
                        variant="unstyled"
                        id="signin-password"
                        aria-invalid={Boolean(signinErrors.password)}
                        aria-describedby={
                          signinErrors.password
                            ? "signin-password-error"
                            : undefined
                        }
                        type={showSigninPw ? "text" : "password"}
                        className={`field-input has-toggle ${signinErrors.password ? "is-invalid" : ""}`}
                        data-interactive
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        value={signinPassword}
                        onChange={(e) => {
                          setSigninPassword(e.target.value);
                          setSigninErrors((prev) => ({
                            ...prev,
                            password: undefined,
                            general: undefined,
                          }));
                        }}
                      />
                      <Button
                        variant="unstyled"
                        type="button"
                        className="pw-eye-btn"
                        data-interactive
                        onClick={() => setShowSigninPw((prev) => !prev)}
                        aria-label={
                          showSigninPw ? "Hide password" : "Show password"
                        }
                      >
                        {showSigninPw ? (
                          <EyeOff size={16} aria-hidden="true" />
                        ) : (
                          <Eye size={16} aria-hidden="true" />
                        )}
                      </Button>
                    </div>
                    {signinErrors.password && (
                      <p
                        id="signin-password-error"
                        className="field-error is-visible"
                        role="alert"
                      >
                        {signinErrors.password}
                      </p>
                    )}
                  </div>

                  <div className="session-row">
                    <label className="checkbox-label" data-interactive>
                      <Input
                        variant="unstyled"
                        type="checkbox"
                        className="flat-checkbox"
                        defaultChecked
                      />
                      <span>Remember session</span>
                    </label>
                    {/* <span
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: "10.5px",
                        color: "var(--text-tertiary)",
                      }}
                    >
                      JWT / TLS
                    </span> */}
                  </div>

                  <Button
                    variant="unstyled"
                    type="submit"
                    className="primary-cta"
                    data-interactive
                    disabled={isSigninLoading}
                  >
                    {isSigninLoading ? (
                      <>
                        <svg
                          className="spin"
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          aria-hidden="true"
                        >
                          <circle
                            cx="12"
                            cy="12"
                            r="9.5"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeOpacity="0.25"
                          />
                          <path
                            d="M12 2.5A9.5 9.5 0 0 1 21.5 12"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                          />
                        </svg>
                        <span>Processing...</span>
                      </>
                    ) : (
                      <span>Sign in to WorkSphere</span>
                    )}
                  </Button>
                </form>

                <p className="auth-footer-note">
                  New to WorkSphere?
                  <AuthRouteLink
                    href="/register"
                    className="switch-view-btn"
                    data-interactive
                  >
                    Create an account
                  </AuthRouteLink>
                </p>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
