import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { LogIn, LogOut, Mail, X } from "lucide-react";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  userEmail: string | null;
  configured: boolean;
  requestOtp: (email: string) => Promise<void>;
  verifyOtp: (email: string, token: string) => Promise<void>;
  signOut: () => Promise<void>;
}

type Step = "email" | "code";

export function AuthModal({
  open,
  onClose,
  userEmail,
  configured,
  requestOtp,
  verifyOtp,
  signOut,
}: AuthModalProps) {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setStep("email");
      setToken("");
      setError(null);
      setPending(false);
    }
  }, [open]);

  if (!open) return null;

  const handleSendCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await requestOtp(email.trim());
      setStep("code");
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Couldn't send the code.",
      );
    } finally {
      setPending(false);
    }
  };

  const handleVerify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await verifyOtp(email.trim(), token.trim());
      onClose();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "That code didn't work.",
      );
    } finally {
      setPending(false);
    }
  };

  const handleSignOut = async () => {
    setPending(true);
    setError(null);
    try {
      await signOut();
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't sign out.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal glass"
        role="dialog"
        aria-label="Account"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal__header">
          <h2 className="modal__title">Account</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {!configured ? (
          <p className="auth-modal__note">
            Supabase isn't configured yet. Add <code>VITE_SUPABASE_URL</code>{" "}
            and <code>VITE_SUPABASE_ANON_KEY</code> to <code>.env.local</code>{" "}
            to enable cloud sync.
          </p>
        ) : userEmail ? (
          <div className="auth-modal__signed-in">
            <p className="auth-modal__email" title={userEmail}>
              {userEmail}
            </p>
            <p className="auth-modal__note">
              You're signed in — playlists now sync across devices.
            </p>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleSignOut}
              disabled={pending}
            >
              <LogOut size={16} /> Sign out
            </button>
          </div>
        ) : step === "email" ? (
          <form className="auth-modal__form" onSubmit={handleSendCode}>
            <p className="auth-modal__note">
              Enter your email and we'll send a one-time sign-in code.
            </p>
            <input
              className="input"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              aria-label="Email address"
              autoComplete="email"
              required
            />
            {error && <p className="auth-modal__error">{error}</p>}
            <button
              type="submit"
              className="btn btn-primary"
              disabled={pending || !email.trim()}
            >
              <Mail size={16} /> Send code
            </button>
          </form>
        ) : (
          <form className="auth-modal__form" onSubmit={handleVerify}>
            <p className="auth-modal__note">
              Enter the 6-digit code sent to{" "}
              <span className="auth-modal__email">{email}</span>.
            </p>
            <input
              className="input"
              value={token}
              onChange={(event) => setToken(event.target.value)}
              placeholder="000000"
              aria-label="Sign-in code"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
            />
            {error && <p className="auth-modal__error">{error}</p>}
            <button
              type="submit"
              className="btn btn-primary"
              disabled={pending || !token.trim()}
            >
              <LogIn size={16} /> Sign in
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
