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
  signInWithGoogle: () => Promise<void>;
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
  signInWithGoogle,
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

  const handleGoogleSignIn = async () => {
    setPending(true);
    setError(null);
    try {
      await signInWithGoogle();
      // OAuth redirects away from the SPA; the modal closes on return via session.
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Google sign-in failed.",
      );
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
          <div className="auth-modal__form">
            <button
              type="button"
              className="btn btn-ghost auth-modal__google"
              onClick={handleGoogleSignIn}
              disabled={pending}
            >
              <svg
                className="auth-modal__google-icon"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M23.52 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.46a5.53 5.53 0 0 1-2.4 3.62v3.01h3.88c2.27-2.09 3.58-5.17 3.58-8.82z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3.01c-1.08.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.72-4.95H1.27v3.11A12 12 0 0 0 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.28a7.2 7.2 0 0 1 0-4.56V6.61H1.27a12 12 0 0 0 0 10.78l4.01-3.11z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.77c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4.01 3.11C6.22 6.88 8.87 4.77 12 4.77z"
                />
              </svg>
              Continue with Google
            </button>
            <div className="auth-modal__divider">
              <span>or</span>
            </div>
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
          </div>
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
