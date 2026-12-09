import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import CloseRounded from "@mui/icons-material/CloseRounded";
import LoginRounded from "@mui/icons-material/LoginRounded";
import LogoutRounded from "@mui/icons-material/LogoutRounded";
import MailRounded from "@mui/icons-material/MailRounded";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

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

const TITLE_ID = "auth-modal-title";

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

  const googleIcon = (
    <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: 18, height: 18 }}>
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
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      aria-labelledby={TITLE_ID}
    >
      <DialogTitle
        id={TITLE_ID}
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          pr: 2,
          pb: 1,
        }}
      >
        <Typography variant="h6">Account</Typography>
        <IconButton size="small" aria-label="Close" onClick={onClose}>
          <CloseRounded fontSize="small" />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: 1 }}>
        {!configured ? (
          <Typography variant="body2" color="text.secondary">
            Supabase isn't configured yet. Add{" "}
            <Box component="code" sx={{ color: "text.primary" }}>
              VITE_SUPABASE_URL
            </Box>{" "}
            and{" "}
            <Box component="code" sx={{ color: "text.primary" }}>
              VITE_SUPABASE_ANON_KEY
            </Box>{" "}
            to{" "}
            <Box component="code" sx={{ color: "text.primary" }}>
              .env.local
            </Box>{" "}
            to enable cloud sync.
          </Typography>
        ) : userEmail ? (
          <Stack spacing={1.5} sx={{ alignItems: "flex-start" }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
              <Avatar
                sx={{
                  width: 44,
                  height: 44,
                  bgcolor: "primary.main",
                  color: "background.default",
                  fontWeight: 700,
                }}
              >
                {userEmail.charAt(0).toUpperCase()}
              </Avatar>
              <Typography variant="body1" sx={{ overflowWrap: "anywhere" }}>
                {userEmail}
              </Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary">
              You're signed in — playlists now sync across devices.
            </Typography>
            <Button
              variant="outlined"
              startIcon={<LogoutRounded />}
              onClick={() => void handleSignOut()}
              disabled={pending}
            >
              Sign out
            </Button>
          </Stack>
        ) : step === "email" ? (
          <Stack spacing={1.5}>
            <Button
              variant="outlined"
              fullWidth
              startIcon={googleIcon}
              onClick={() => void handleGoogleSignIn()}
              disabled={pending}
            >
              Continue with Google
            </Button>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.5,
              }}
            >
              <Box sx={{ flex: 1, height: 1, bgcolor: "divider" }} />
              <Typography variant="caption" color="text.disabled">
                or
              </Typography>
              <Box sx={{ flex: 1, height: 1, bgcolor: "divider" }} />
            </Box>
            <form onSubmit={handleSendCode}>
              <Stack spacing={1.5}>
                <Typography variant="body2" color="text.secondary">
                  Enter your email and we'll send a one-time sign-in code.
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                  slotProps={{
                    htmlInput: { "aria-label": "Email address" },
                  }}
                />
                {error && (
                  <Typography variant="body2" color="error">
                    {error}
                  </Typography>
                )}
                <Button
                  type="submit"
                  variant="contained"
                  startIcon={<MailRounded />}
                  disabled={pending || !email.trim()}
                >
                  Send code
                </Button>
              </Stack>
            </form>
          </Stack>
        ) : (
          <form onSubmit={handleVerify}>
            <Stack spacing={1.5}>
              <Typography variant="body2" color="text.secondary">
                Enter the 6-digit code sent to{" "}
                <Box component="span" sx={{ color: "text.primary" }}>
                  {email}
                </Box>
                .
              </Typography>
              <TextField
                fullWidth
                size="small"
                value={token}
                onChange={(event) => setToken(event.target.value)}
                placeholder="000000"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                slotProps={{
                  htmlInput: { "aria-label": "Sign-in code" },
                }}
              />
              {error && (
                <Typography variant="body2" color="error">
                  {error}
                </Typography>
              )}
              <Button
                type="submit"
                variant="contained"
                startIcon={<LoginRounded />}
                disabled={pending || !token.trim()}
              >
                Sign in
              </Button>
            </Stack>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
