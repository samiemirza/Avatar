import { FormEvent, useMemo, useState } from "react";
import type { AuthSession } from "../../auth/localAuth";
import { login, signUp } from "../../auth/localAuth";
import AuthParticleField from "./AuthParticleField";

type AuthMode = "login" | "signup";

interface AuthPageProps {
  onAuthenticated: (session: AuthSession) => void;
}

function validate(mode: AuthMode, name: string, email: string, password: string) {
  if (mode === "signup" && name.trim().length < 2) {
    return "Enter your name to create an account.";
  }
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
    return "Enter a valid email address.";
  }
  if (password.length < 8) {
    return "Use at least 8 characters for your password.";
  }
  return "";
}

export default function AuthPage({ onAuthenticated }: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const title = mode === "login" ? "Welcome back" : "Create account";
  const submitLabel = mode === "login" ? "Log in" : "Sign up";
  const alternateLabel = mode === "login" ? "Create an account" : "Use existing account";
  const helperText = useMemo(
    () =>
      mode === "login"
        ? "Sign in to continue exploring the anatomy workspace."
        : "Set up a secure workspace profile for organ selection and review.",
    [mode],
  );

  const handleModeChange = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError("");
  };

  const handleLandingAction = (nextMode: AuthMode) => {
    handleModeChange(nextMode);
    setIsAuthOpen(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = validate(mode, name, email, password);
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      const session =
        mode === "login" ? await login(email, password) : await signUp(name, email, password);
      onAuthenticated(session);
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "Unable to authenticate.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className={`auth-page ${isAuthOpen ? "is-auth-open" : ""}`}>
      <div className="auth-background" aria-hidden="true">
        <AuthParticleField />
      </div>

      <section className="auth-landing" aria-label="Avatar landing">
        <h1>AVATAR</h1>
        <div className="auth-landing-actions">
          <button type="button" onClick={() => handleLandingAction("login")}>
            Log in
          </button>
          <button type="button" onClick={() => handleLandingAction("signup")}>
            Sign up
          </button>
        </div>
      </section>

      <section
        className={`auth-panel ${isAuthOpen ? "is-open" : ""}`}
        aria-labelledby="auth-title"
        aria-hidden={!isAuthOpen}
      >
        <div className="auth-panel-inner">
          <div className="auth-mode-switch" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              className={mode === "login" ? "is-active" : ""}
              onClick={() => handleModeChange("login")}
              role="tab"
              aria-selected={mode === "login"}
            >
              Log in
            </button>
            <button
              type="button"
              className={mode === "signup" ? "is-active" : ""}
              onClick={() => handleModeChange("signup")}
              role="tab"
              aria-selected={mode === "signup"}
            >
              Sign up
            </button>
          </div>

          <div className="auth-heading">
            <h2 id="auth-title">{title}</h2>
            <p>{helperText}</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className={`auth-field auth-signup-field ${mode === "signup" ? "is-visible" : ""}`}>
              <label htmlFor="auth-name">Name</label>
              <input
                id="auth-name"
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                disabled={mode === "login"}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="auth-email">Email</label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
              />
            </div>

            <div className="auth-field">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
              />
            </div>

            <div className="auth-error" role="status" aria-live="polite">
              {error}
            </div>

            <button type="submit" className="auth-submit" disabled={isSubmitting}>
              {isSubmitting ? "Authenticating..." : submitLabel}
            </button>
          </form>

          <button
            type="button"
            className="auth-alternate"
            onClick={() => handleModeChange(mode === "login" ? "signup" : "login")}
          >
            {alternateLabel}
          </button>
        </div>
      </section>
    </main>
  );
}
