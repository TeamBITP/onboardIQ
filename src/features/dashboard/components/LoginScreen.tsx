import { Command } from "lucide-react";
import { useState, type FormEvent } from "react";

export interface LoginScreenProps {
  email: string;
  password: string;
  error: string;
  busy: boolean;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSignIn: (event: FormEvent<HTMLFormElement>) => void;
  onSignUp: (event: FormEvent<HTMLFormElement>, name: string, email: string, password: string) => void;
}

export function LoginScreen({ email, password, error, busy, onEmailChange, onPasswordChange, onSignIn, onSignUp }: LoginScreenProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");

  return (
    <main className="auth-shell">
      <a className="brand auth-brand" href="#">
        <span className="brand-mark"><Command size={19} strokeWidth={2.2} /></span>
        <span>onboard<span className="brand-iq">IQ</span></span>
      </a>
      <form className="auth-card" onSubmit={mode === "signin" ? onSignIn : (event) => onSignUp(event, name, signupEmail, signupPassword)}>
        <span className="eyebrow">SECURE WORKSPACE</span>
        <h1>{mode === "signin" ? "Sign in to OnboardIQ" : "Create your account"}</h1>
        <p>{mode === "signin" ? "Use your email and password to continue." : "Create an employee account to start your onboarding journey."}</p>
        {error && <div className="auth-error" role="alert">{error}</div>}
        {mode === "signup" && <label>
          Full name
          <input name="name" autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} />
        </label>}
        <label>
          Email
          <input name="email" type="email" autoComplete="email" autoCapitalize="none" required value={mode === "signin" ? email : signupEmail} onChange={(event) => mode === "signin" ? onEmailChange(event.target.value) : setSignupEmail(event.target.value)} />
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} required value={mode === "signin" ? password : signupPassword} onChange={(event) => mode === "signin" ? onPasswordChange(event.target.value) : setSignupPassword(event.target.value)} />
        </label>
        <button className="primary-button full-button" type="submit" disabled={busy}>
          {busy ? (mode === "signin" ? "Signing in…" : "Creating account…") : (mode === "signin" ? "Sign in" : "Create account")}
        </button>
        <p className="auth-help">
          {mode === "signin" ? <>New here? <button type="button" className="text-button" onClick={() => setMode("signup")}>Create an account</button></> : <>Already registered? <button type="button" className="text-button" onClick={() => setMode("signin")}>Sign in</button></>}
        </p>
      </form>
    </main>
  );
}
