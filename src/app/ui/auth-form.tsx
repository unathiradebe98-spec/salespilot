"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const AUTH_REDIRECT_ORIGIN = "https://salespilot-git-gemini-workspace-integration-sales-2930.vercel.app";

export default function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [workspace, setWorkspace] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  async function sendPasswordReset() {
    const emailInput = document.getElementById("auth-email") as HTMLInputElement | null;
    const normalizedEmail = (emailInput?.value ?? email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setMessage({ kind: "error", text: "Enter your email address first, then choose Forgot password." });
      return;
    }
    setResetBusy(true);
    setMessage(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo: `${AUTH_REDIRECT_ORIGIN}/auth/callback?next=/reset-password`,
      });
      if (error) throw error;
      setMessage({ kind: "success", text: "If an account exists for this email, a password reset link has been sent. Check your inbox and spam folder." });
    } catch (error) {
      setMessage({ kind: "error", text: error instanceof Error ? error.message : "Unable to send a reset link. Please try again." });
    } finally {
      setResetBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const formData = new FormData(event.currentTarget);
    const normalizedEmail = String(formData.get("email") ?? "").trim().toLowerCase();
    const submittedPassword = String(formData.get("password") ?? "");
    const submittedFullName = String(formData.get("full_name") ?? "");
    const submittedWorkspace = String(formData.get("workspace_name") ?? "");

    try {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        throw new Error("Please enter a valid email address.");
      }
      if (submittedPassword.length < 6) {
        throw new Error("Password must contain at least 6 characters.");
      }
      if (mode === "signup" && (!submittedFullName.trim() || !submittedWorkspace.trim())) {
        throw new Error("Please enter your name and business workspace name.");
      }

      const supabase = createClient();
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password: submittedPassword,
          options: {
            data: {
              full_name: submittedFullName.trim(),
              workspace_name: submittedWorkspace.trim(),
            },
            emailRedirectTo: `${AUTH_REDIRECT_ORIGIN}/auth/callback?next=/dashboard`,
          },
        });
        if (error) throw error;
        if (!data.session) {
          setMessage({
            kind: "success",
            text: "Account registered. Check your email to confirm your address, then sign in.",
          });
        } else {
          window.location.assign("/dashboard");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password: submittedPassword,
        });
        if (error) throw error;
        window.location.assign("/dashboard");
      }
    } catch (error) {
      setMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "Something went wrong. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-visual">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">SP</div>
          <div className="brand-name">
            SalesPilot
            <small>BUSINESS SALES WORKSPACE</small>
          </div>
        </div>
        <div className="auth-copy">
          <div className="eyebrow">THE SMARTER SALES WORKSPACE</div>
          <h1>Turn better follow-ups into better sales.</h1>
          <p>Keep your leads, deals, quotations and customer follow-ups moving in one clear workspace.</p>
        </div>
        <div className="auth-footnote">Built for growing teams and practical day-to-day selling.</div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div className="eyebrow">YOUR BUSINESS, IN CONTROL</div>
          <h2>{mode === "signin" ? "Sign in to SalesPilot" : "Create your workspace"}</h2>
          <p className="subtle">
            {mode === "signin"
              ? "Enter your account details to manage leads, deals and follow-ups."
              : "Create a secure account for your business workspace."}
          </p>

          {message && (
            <div className={message.kind === "error" ? "error-note" : "success-note"} role={message.kind === "error" ? "alert" : "status"}>
              {message.text}
            </div>
          )}

          <form onSubmit={submit}>
            {mode === "signup" && (
              <>
                <div className="field">
                  <label htmlFor="auth-full-name">FULL NAME</label>
                  <input id="auth-full-name" name="full_name" value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" required />
                </div>
                <div className="field">
                  <label htmlFor="auth-workspace">BUSINESS WORKSPACE</label>
                  <input id="auth-workspace" name="workspace_name" value={workspace} onChange={(event) => setWorkspace(event.target.value)} autoComplete="organization" required />
                </div>
              </>
            )}
            <div className="field">
              <label htmlFor="auth-email">EMAIL ADDRESS</label>
              <input id="auth-email" name="email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={email} onChange={(event) => setEmail(event.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="auth-password">PASSWORD</label>
              <input id="auth-password" name="password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} required />
            </div>
            <button className="primary-btn full" type="submit" disabled={busy}>
              {busy ? "Please wait..." : mode === "signin" ? "Sign in" : "Create workspace"}
            </button>
            {mode === "signin" && (
              <div style={{ textAlign: "right", marginTop: 8 }}>
                <button type="button" className="text-btn" onClick={sendPasswordReset} disabled={resetBusy}>
                  {resetBusy ? "Sending reset link..." : "Forgot password?"}
                </button>
              </div>
            )}
          </form>

          <div className="auth-switch">
            {mode === "signin" ? "New to SalesPilot?" : "Already have an account?"}
            <button type="button" className="text-btn" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setMessage(null); }}>
              {mode === "signin" ? "Create an account" : "Sign in"}
            </button>
          </div>
          <div className="guest-entry">
            <div>
              <strong>Explore the updated SalesPilot preview</strong>
              <span>Try the workspace with fictional sample data.</span>
            </div>
            <Link className="guest-link" href="/demo">Open preview</Link>
          </div>
          <div className="auth-legal">Your account is secured through Supabase authentication.</div>
        </div>
      </section>
    </main>
  );
}
