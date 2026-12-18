"use client";

import { invitationEntry } from "../invite/accept/recovery";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandMark } from "@/src/features/salespilot-2/components/BrandMark";
import { createClient } from "@/lib/supabase/client";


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
  const [inviteToken, setInviteToken] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("authError") === "invalid-link") {
      setMessage({ kind: "error", text: "This link is invalid or has expired. Request a new link or sign in again." });
    }
    const invite = invitationEntry(params);
    if (invite) { setInviteToken(invite.token); setMode(invite.mode); }
  }, []);

  async function sendPasswordReset() {
    const emailInput = document.getElementById("auth-email") as HTMLInputElement | null;
    const normalizedEmail = (emailInput?.value ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setMessage({ kind: "error", text: "Enter your email address first, then choose Forgot password." });
      return;
    }
    setResetBusy(true);
    setMessage(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo: window.location.origin + "/auth/callback?next=/reset-password",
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
      if (mode === "signup" && (!submittedFullName.trim() || (!inviteToken && !submittedWorkspace.trim()))) {
        throw new Error(inviteToken ? "Please enter your full name." : "Please enter your name and business workspace name.");
      }

      const supabase = createClient();
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password: submittedPassword,
          options: {
            data: {
              full_name: submittedFullName.trim(),
              ...(inviteToken ? {} : { workspace_name: submittedWorkspace.trim() }),
            },
            emailRedirectTo: (() => {
              const callback = new URL("/auth/callback", window.location.origin);
              callback.searchParams.set(
                "next",
                inviteToken ? "/invite/accept?token=" + encodeURIComponent(inviteToken) : "/dashboard/pilot",
              );
              return callback.toString();
            })(),
          },
        });
        if (error) throw error;
        if (!data.session) {
          setMessage({
            kind: "success",
            text: inviteToken
              ? "Account registered. Confirm your email, then the invitation link will finish joining your workspace."
              : "Account registered. Check your email to confirm your address, then sign in.",
          });
        } else {
          window.location.assign(inviteToken ? "/invite/accept?token=" + encodeURIComponent(inviteToken) : "/dashboard/pilot");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password: submittedPassword,
        });
        if (error) throw error;
        window.location.assign(inviteToken ? "/invite/accept?token=" + encodeURIComponent(inviteToken) : "/dashboard/pilot");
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
          <span className="brand-logo-plate">
            <BrandMark
              variant="full"
              width={220}
              className="brand-logo-full"
            />
          </span>
        </div>
        <div className="auth-copy salespilot-intro">
          <div className="eyebrow">SalesPilot by Narwhal</div>
          <h1>Turn better follow-ups into better sales.</h1>
          <p>Keep your leads, deals, quotations and customer follow-ups moving in one clear workspace.</p>
        </div>
        <div className="auth-footnote">Built for growing teams and practical day-to-day selling.</div>
      </section>

      <section className="auth-panel">
        <div className="auth-card salespilot-auth-card">
          <div className="eyebrow">YOUR BUSINESS, IN CONTROL</div>
          <h2>{inviteToken ? (mode === "signin" ? "Sign in to accept invite" : "Join a workspace") : mode === "signin" ? "Sign in to SalesPilot" : "Create your workspace"}</h2>
          <p className="subtle">
            {inviteToken
              ? "You have a secure invitation to join a business workspace. Use the email address the invitation was sent to."
              : mode === "signin"
                ? "Enter your account details to manage leads, deals and follow-ups."
                : "Create a secure account for your business workspace."}
          </p>

          {message && (
            <div className={message.kind === "error" ? "error-note" : "success-note"} role={message.kind === "error" ? "alert" : "status"}>
              {message.text}
            </div>
          )}

          <form onSubmit={submit} autoComplete="on">
            {mode === "signup" && (
              <>
                <div className="field">
                  <label htmlFor="auth-full-name">FULL NAME</label>
                  <input id="auth-full-name" name="full_name" defaultValue={fullName} autoComplete="name" required />
                </div>
                {inviteToken ? (
                  <div className="readonly-note">Your invitation already selects the correct business workspace. You will join it after confirming your email.</div>
                ) : (
                  <div className="field">
                    <label htmlFor="auth-workspace">WORKSPACE NAME · PERSONAL OR COMPANY</label>
                    <input minLength={2} maxLength={100} id="auth-workspace" name="workspace_name" defaultValue={workspace} autoComplete="organization" required />
                  </div>
                )}
              </>
            )}
            <div className="field">
              <label htmlFor="auth-email">EMAIL ADDRESS</label>
              <input id="auth-email" name="email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} defaultValue={email} required />
            </div>
            <div className="field">
              <label htmlFor="auth-password">PASSWORD</label>
              <input id="auth-password" name="password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={6} defaultValue={password} required />
            </div>
            <button className="primary-btn full" type="submit" disabled={busy}>
              {busy ? "Please wait..." : mode === "signin" ? "Sign in" : inviteToken ? "Create account & accept invite" : "Create workspace"}
            </button>
            {mode === "signin" && (
              <div className="forgot-password-row" style={{ textAlign: "right", marginTop: 8 }}>
                <button type="button" className="text-btn forgot-password-btn" onClick={sendPasswordReset} disabled={resetBusy} aria-label="Forgot password">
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
              <strong>Explore SalesPilot by Narwhal</strong>
              <span>Try the workspace with fictional sample data.</span>
            </div>
            <Link className="guest-link" href="/preview/index.html">Mobile preview</Link><Link className="guest-link" href="/demo">Desktop preview</Link>
          </div>
          <p className="subtle" style={{marginTop:12}}>Private testing only. Use fictional customer records. <Link href="/pilot-privacy">Pilot guide, terms and privacy</Link>.</p>
          <details className="auth-legal"><summary>Privacy and workspace access</summary>
          <p>SalesPilot by Narwhal uses Supabase to store your profile, contacts, tasks and sales. Your workspace team can see shared customer records and activity. The global ranking is optional. Use fictional customer records only during this pilot. Ask your workspace owner about access, corrections or deletion.</p></details>
        </div>
      </section>
    </main>
  );
}
