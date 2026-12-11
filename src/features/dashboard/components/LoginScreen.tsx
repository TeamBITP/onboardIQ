import { ArrowRight, Command, ListChecks, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Input } from "@/components/ui/input";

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
    <main className="workspace-canvas grid min-h-dvh content-center bg-background px-4 py-5 text-foreground sm:px-8 lg:py-10">
      <div className="mx-auto grid w-full max-w-6xl overflow-hidden rounded-3xl border border-blue-200/70 bg-white shadow-2xl shadow-blue-950/15 lg:min-h-[650px] lg:grid-cols-[1.1fr_1fr]">
        <section className="relative isolate flex flex-col justify-between gap-5 overflow-hidden bg-linear-to-br from-[#101b36] via-[#1d3982] to-[#075e66] p-6 text-white sm:p-9 lg:gap-12 lg:p-12">
          <div className="pointer-events-none absolute -right-28 -top-32 -z-10 size-[28rem] rounded-full border border-cyan-200/30 bg-cyan-200/10 shadow-[0_0_100px_25px_rgba(125,211,252,0.14)]" aria-hidden="true" />
          <div className="inline-flex items-center gap-3 text-xl font-bold tracking-tight">
            <span className="grid size-10 place-items-center rounded-xl border border-white/30 bg-white/15 backdrop-blur"><Command size={21} aria-hidden="true" /></span>
            <span>onboard<span className="text-teal-200">IQ</span></span>
          </div>
          <div>
            <h2 className="max-w-md text-2xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">Your onboarding workspace</h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-blue-100 lg:text-base">A shared place for new joinees and managers to coordinate onboarding, requests, and approvals.</p>
          </div>
          <ul className="hidden gap-3 text-sm text-blue-50 lg:grid">
            <li className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/10 px-4 py-3"><ListChecks size={19} className="text-teal-200" aria-hidden="true" /> New joinees track tasks and support requests</li>
            <li className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/10 px-4 py-3"><Users size={19} className="text-teal-200" aria-hidden="true" /> Managers review approvals and team progress</li>
          </ul>
        </section>
        <form
          className="mx-auto w-full max-w-md self-center p-6 sm:p-9 lg:p-10"
          onSubmit={isSignIn ? onSignIn : (event) => onSignUp(event, name, signupEmail, signupPassword)}
        >
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            {isSignIn ? "Sign in to OnboardIQ" : "Create your account"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {isSignIn ? "Sign in with your new joinee or manager account." : "Create a new joinee account to start onboarding."}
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
                <Input className="mt-2 h-11 border-blue-200 bg-background/60" name="name" autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} />
              </label>
            )}
            <label className="block text-sm font-medium text-foreground">
              Email
              <Input
                className="mt-2 h-11 border-blue-200 bg-background/60"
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
              <Input
                className="mt-2 h-11 border-blue-200 bg-background/60"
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
            className="assistant-action mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
            type="submit"
            disabled={busy}
          >
            {busy ? (isSignIn ? "Signing in…" : "Creating account…") : (isSignIn ? "Sign in" : "Create account")}
            {!busy && <ArrowRight size={17} aria-hidden="true" />}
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
      </div>
    </main>
  );
}
