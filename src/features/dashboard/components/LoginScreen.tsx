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

const fieldClassName =
  "mt-2 w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-foreground shadow-sm outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-muted";

export function LoginScreen({
  email,
  password,
  error,
  busy,
  onEmailChange,
  onPasswordChange,
  onSignIn,
  onSignUp,
}: LoginScreenProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");

  const isSignIn = mode === "signin";

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-8 text-foreground">
      <a
        className="absolute left-6 top-6 inline-flex items-center gap-2 text-lg font-extrabold tracking-tight text-foreground no-underline sm:left-8 sm:top-8"
        href="#"
      >
        <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-md shadow-primary/20">
          <Command size={19} strokeWidth={2.2} />
        </span>
        <span>
          onboard<span className="text-primary">IQ</span>
        </span>
      </a>

      <form
        className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl shadow-slate-200/60 sm:p-8"
        onSubmit={isSignIn ? onSignIn : (event) => onSignUp(event, name, signupEmail, signupPassword)}
      >
        <span className="text-[10px] font-bold tracking-[0.14em] text-muted-foreground">SECURE WORKSPACE</span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">
          {isSignIn ? "Sign in to OnboardIQ" : "Create your account"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {isSignIn ? "Use your email and password to continue." : "Create an employee account to start your onboarding journey."}
        </p>

        {error && (
          <div className="mt-5 rounded-lg border border-error/20 bg-error/10 px-3 py-2.5 text-sm text-error" role="alert">
            {error}
          </div>
        )}

        <div className="mt-6 space-y-4">
          {!isSignIn && (
            <label className="block text-sm font-medium text-foreground">
              Full name
              <input className={fieldClassName} name="name" autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} />
            </label>
          )}
          <label className="block text-sm font-medium text-foreground">
            Email
            <input
              className={fieldClassName}
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              required
              value={isSignIn ? email : signupEmail}
              onChange={(event) => isSignIn ? onEmailChange(event.target.value) : setSignupEmail(event.target.value)}
            />
          </label>
          <label className="block text-sm font-medium text-foreground">
            Password
            <input
              className={fieldClassName}
              name="password"
              type="password"
              autoComplete={isSignIn ? "current-password" : "new-password"}
              required
              value={isSignIn ? password : signupPassword}
              onChange={(event) => isSignIn ? onPasswordChange(event.target.value) : setSignupPassword(event.target.value)}
            />
          </label>
        </div>

        <button
          className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
          type="submit"
          disabled={busy}
        >
          {busy ? (isSignIn ? "Signing in…" : "Creating account…") : (isSignIn ? "Sign in" : "Create account")}
        </button>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {isSignIn ? (
            <>
              New here?{" "}
              <button className="font-semibold text-primary underline-offset-4 hover:underline" type="button" onClick={() => setMode("signup")}>
                Create an account
              </button>
            </>
          ) : (
            <>
              Already registered?{" "}
              <button className="font-semibold text-primary underline-offset-4 hover:underline" type="button" onClick={() => setMode("signin")}>
                Sign in
              </button>
            </>
          )}
        </p>
      </form>
    </main>
  );
}
