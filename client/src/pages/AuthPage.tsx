import { MailCheck } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link as RouterLink, Navigate, useLocation, useNavigate } from "react-router";
import { useAuth } from "@/state/AuthContext";

type Mode = "login" | "signup";

/** Log in and sign up share one page; `mode` decides which form shows. */
export function AuthPage({ mode }: { mode: Mode }) {
  const { session, signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = (location.state as { from?: string } | null)?.from ?? "/";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmSentTo, setConfirmSentTo] = useState<string | null>(null);

  if (session) return <Navigate to={returnTo} replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "login") {
        await signIn(email.trim(), password);
        navigate(returnTo, { replace: true });
      } else {
        const { needsConfirmation } = await signUp(email.trim(), password, name.trim());
        if (needsConfirmation) setConfirmSentTo(email.trim());
        else navigate("/", { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-10 sm:justify-center">
      <div className="brutal-sm mb-8 -rotate-3 rounded-[10px] bg-marigold px-4 pb-1.5 pt-2.5">
        <span className="headline text-[40px]">Curio</span>
      </div>

      <div className="brutal w-full max-w-[26rem] rounded-[14px] bg-sheet p-6 sm:p-8">
        {confirmSentTo ? (
          <div role="status">
            <span className="brutal-sm grid size-14 place-items-center rounded-[12px] bg-lagoon">
              <MailCheck size={28} strokeWidth={2.25} />
            </span>
            <h1 className="headline mt-5 text-[30px]">Check your email</h1>
            <p className="mt-3 text-[15.5px] leading-[1.5]">
              We sent a confirmation link to <strong>{confirmSentTo}</strong>. Open it on this device to finish making your account.
            </p>
            <RouterLink to="/login" className="mt-6 inline-block font-bold underline underline-offset-4">
              Back to log in
            </RouterLink>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate={false}>
            <h1 className="headline text-[34px]">{mode === "login" ? "Log in" : "Make an account"}</h1>
            <p className="mt-3 text-[15px] text-ink-soft">
              {mode === "login" ? "Your library is waiting." : "A home for everything you find online."}
            </p>

            <div className="mt-6 space-y-4">
              {mode === "signup" && (
                <Field label="Your name" htmlFor="name">
                  <input
                    id="name"
                    autoComplete="name"
                    required
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputClass}
                  />
                </Field>
              )}
              <Field label="Email" htmlFor="email">
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Password" htmlFor="password" hint={mode === "signup" ? "At least 8 characters." : undefined}>
                <input
                  id="password"
                  type="password"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  required
                  minLength={mode === "signup" ? 8 : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>

            {error && (
              <p role="alert" className="brutal-sm mt-5 rounded-[8px] bg-brick px-3 py-2 text-[14px] font-semibold">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="brutal pressable mt-6 h-12 w-full rounded-[10px] bg-marigold text-[16px] font-extrabold disabled:opacity-60"
            >
              {busy ? "One moment…" : mode === "login" ? "Log in" : "Make my account"}
            </button>

            <p className="mt-5 text-center text-[14.5px]">
              {mode === "login" ? "New here? " : "Already have an account? "}
              <RouterLink
                to={mode === "login" ? "/signup" : "/login"}
                state={location.state}
                className="font-bold underline underline-offset-4"
              >
                {mode === "login" ? "Make an account" : "Log in"}
              </RouterLink>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

const inputClass =
  "brutal-sm h-12 w-full rounded-[10px] bg-sheet px-3.5 text-[16px] font-medium outline-none focus:bg-paper focus:shadow-[4px_4px_0_#000]";

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13.5px] font-bold">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-[12.5px] text-muted">{hint}</p>}
    </div>
  );
}
