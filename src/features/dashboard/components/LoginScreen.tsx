import { Command } from "lucide-react";
import type { FormEvent } from "react";

export interface LoginScreenProps {
  /** Username input value */
  username: string;
  /** Password input value */
  password: string;
  /** Error message to display */
  error: string;
  /** Busy state (signing in...) */
  busy: boolean;
  /** Called when username changes */
  onUsernameChange: (value: string) => void;
  /** Called when password changes */
  onPasswordChange: (value: string) => void;
  /** Called when form is submitted */
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

/** Sign-in screen component */
export function LoginScreen({ username, password, error, busy, onUsernameChange, onPasswordChange, onSubmit }: LoginScreenProps) {
  return (
    <main className="auth-shell">
      <a className="brand auth-brand" href="#">
        <span className="brand-mark"><Command size={19} strokeWidth={2.2} /></span>
        <span>onboard<span className="brand-iq">IQ</span></span>
      </a>

      <form className="auth-card" onSubmit={onSubmit}>
        <span className="eyebrow">SECURE WORKSPACE</span>
        <h1>Sign in to OnboardIQ</h1>
        <p>Use your Utkarsh or manager account to continue.</p>
        {error && <div className="auth-error" role="alert">{error}</div>}

        <label>
          Username
          <input
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            required
            value={username}
            onChange={(event) => onUsernameChange(event.target.value)}
          />
        </label>

        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => onPasswordChange(event.target.value)}
          />
        </label>

        <button className="primary-button full-button" type="submit" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>

        <p className="auth-help">
          Accounts: <strong>utkarsh</strong> and <strong>manager</strong>.
          Configure their passwords in the local .env file.
        </p>
      </form>
    </main>
  );
}