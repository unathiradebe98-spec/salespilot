"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);

    if (password.length < 8) {
      setMessage({ kind: "error", text: "Use at least 8 characters for your new password." });
      return;
    }

    if (password !== confirmPassword) {
      setMessage({ kind: "error", text: "The passwords do not match." });
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      setMessage({ kind: "success", text: "Your password has been updated. You can now continue to SalesPilot." });
      setPassword("");
      setConfirmPassword("");
    } catch (error) {
      setMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "The reset link may have expired. Request a new one and try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-panel" style={{ gridColumn: "1 / -1" }}>
        <div className="auth-card">
          <div className="eyebrow">ACCOUNT SECURITY</div>
          <h2>Choose a new password</h2>
          <p className="subtle">Set a new password for your SalesPilot account.</p>

          {message && (
            <div
              className={message.kind === "error" ? "error-note" : "success-note"}
              role={message.kind === "error" ? "alert" : "status"}
            >
              {message.text}
            </div>
          )}

          <form onSubmit={submit} autoComplete="on">
            <div className="field">
              <label htmlFor="new-password">NEW PASSWORD</label>
              <input
                id="new-password"
                name="new-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="confirm-password">CONFIRM NEW PASSWORD</label>
              <input
                id="confirm-password"
                name="confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
              />
            </div>

            <button className="primary-btn full" type="submit" disabled={busy || message?.kind === "success"}>
              {busy ? "Updating password..." : message?.kind === "success" ? "Password updated" : "Update password"}
            </button>
          </form>

          <div className="auth-switch">
            <Link className="guest-link" href="/">Back to sign in</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
