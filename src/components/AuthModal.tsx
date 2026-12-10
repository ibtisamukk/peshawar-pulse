"use client";

import { useState, type FormEvent } from "react";
import { Loader2, LogIn, ShieldCheck, Sparkles, UserPlus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface AuthModalProps {
  isOpen: boolean;
  reason?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function AuthModal({
  isOpen,
  reason,
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleGuestSignIn() {
    setError(null);
    setInfo(null);
    setGuestLoading(true);
    try {
      const supabase = createClient();
      const guestName =
        displayName.trim() ||
        `Peshawar Resident #${Math.floor(100 + Math.random() * 900)}`;
      const { error: anonError } = await supabase.auth.signInAnonymously({
        options: {
          data: { full_name: guestName },
        },
      });
      if (anonError) {
        setError(
          "Instant guest mode is disabled on this project — use the 1-step email sign up below!"
        );
        return;
      }
      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in as guest.");
    } finally {
      setGuestLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      const supabase = createClient();
      if (mode === "signup") {
        const cleanName =
          displayName.trim() || email.split("@")[0] || "Peshawar Resident";
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: cleanName },
          },
        });
        if (signUpError) throw signUpError;
        if (data.session) {
          onSuccess();
          onClose();
        } else {
          setInfo(
            "Account created! Check your email to confirm, or sign in right away if confirmation is disabled."
          );
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
        onSuccess();
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-2xl border border-emerald-500/30 bg-[#0b131a] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          aria-label="Close sign in dialog"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Verified Community Member
          </div>
          <h2 className="mt-2 text-xl font-bold text-white">
            Join Peshawar Pulse
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {reason ||
              "Sign in with Supabase Auth to report issues, tap 'Still happening', upload photo proof, or mark issues resolved."}
          </p>
        </div>

        {/* Fast Guest Resident Option (Supabase Anonymous Auth) */}
        <div className="mb-4 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3">
          <label className="mb-1.5 block text-[11px] font-medium text-slate-300">
            Your display name (optional)
          </label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Hamza · University Town"
            maxLength={60}
            className="mb-2.5 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
          <button
            type="button"
            disabled={guestLoading}
            onClick={handleGuestSignIn}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {guestLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>Instant Guest Access (1 Click)</span>
          </button>
        </div>

        <div className="relative my-4 flex items-center">
          <div className="flex-grow border-t border-slate-800" />
          <span className="mx-3 text-[11px] uppercase tracking-wider text-slate-500">
            or with email
          </span>
          <div className="flex-grow border-t border-slate-800" />
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-950/80 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition ${
              mode === "signup"
                ? "bg-slate-800 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError(null);
            }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition ${
              mode === "signin"
                ? "bg-slate-800 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Sign In
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="resident@peshawar.pk"
              className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 6 characters"
              className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}
          {info && (
            <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              {info}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:border-emerald-500/50 hover:bg-slate-700 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : mode === "signup" ? (
              <UserPlus className="h-4 w-4" />
            ) : (
              <LogIn className="h-4 w-4" />
            )}
            <span>{mode === "signup" ? "Create Account & Continue" : "Sign In"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
