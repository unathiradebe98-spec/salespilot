"use client";

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { BrandMark } from "@/src/features/salespilot-2/components/BrandMark";
import { createClient } from "@/lib/supabase/client";

type Message = { kind: "error" | "success"; text: string };

export default function AuthForm() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [step, setStep] = useState(1);
  const [fullName, setFullName] = useState("");
  const [workspace, setWorkspace] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [inviteToken, setInviteToken] = useState("");

  const totalSteps = inviteToken ? 2 : 3;
  const stepLabels = inviteToken ? ["Your details", "Secure account"] : ["Your details", "Password", "Company profile"];

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("invite") ?? "";
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token)) {
      setInviteToken(token);
      setMode("signup");
    } else if (params.get("mode") === "signup") {
      setMode("signup");
    }
  }, []);

  useEffect(() => () => {
    if (logoPreview.startsWith("blob:")) URL.revokeObjectURL(logoPreview);
  }, [logoPreview]);

  const normalizedEmail = useMemo(() => email.trim().toLowerCase(), [email]);
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);

  function changeMode(next: "signin" | "signup") {
    setMode(next);
    setStep(1);
    setMessage(null);
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirmPassword(false);
  }

  function validateAccountDetails() {
    if (!fullName.trim()) throw new Error("Please enter your full name.");
    if (!validEmail) throw new Error("Please enter a valid email address.");
  }

  function validatePassword() {
    if (password.length < 8) throw new Error("Use a password with at least 8 characters.");
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      throw new Error("Your password must include at least one letter and one number.");
    }
    if (password !== confirmPassword) throw new Error("Your passwords do not match. Please check both fields.");
  }

  function continueSignup() {
    setMessage(null);
    try {
      if (step === 1) validateAccountDetails();
      if (step === 2) validatePassword();
      if (step < totalSteps) setStep(current => current + 1);
    } catch (error) {
      setMessage({ kind: "error", text: error instanceof Error ? error.message : "Please check the information entered." });
    }
  }

  function chooseLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setMessage({ kind: "error", text: "Please choose a PNG, JPG or WebP image." });
      event.target.value = "";
      return;
    }
    if (file.size > 1024 * 1024) {
      setMessage({ kind: "error", text: "Your company logo must be 1 MB or smaller." });
      event.target.value = "";
      return;
    }
    if (logoPreview.startsWith("blob:")) URL.revokeObjectURL(logoPreview);
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
    setMessage(null);
  }

  async function uploadLogoIfPossible(supabase: ReturnType<typeof createClient>, userId: string) {
    if (!logoFile) return false;
    const { data: membership, error: membershipError } = await supabase
      .from("memberships")
      .select("organization_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (membershipError || !membership?.organization_id) return false;

    const extension = logoFile.type === "image/png" ? "png" : logoFile.type === "image/webp" ? "webp" : "jpg";
    const path = membership.organization_id + "/logo-" + Date.now() + "." + extension;
    const { data: uploaded, error: uploadError } = await supabase.storage
      .from("organization-logos")
      .upload(path, logoFile, { cacheControl: "3600", contentType: logoFile.type, upsert: false });
    if (uploadError) throw uploadError;
    const { data: publicAsset } = supabase.storage.from("organization-logos").getPublicUrl(uploaded.path);
    const { error: updateError } = await supabase
      .from("organizations")
      .update({ logo_url: publicAsset.publicUrl, logo_path: uploaded.path })
      .eq("id", membership.organization_id);
    if (updateError) {
      await supabase.storage.from("organization-logos").remove([uploaded.path]);
      throw updateError;
    }
    return true;
  }

  async function sendPasswordReset() {
    if (!validEmail) {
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
    try {
      if (mode === "signup") {
        validateAccountDetails();
        validatePassword();
        if (!inviteToken && workspace.trim().length < 2) throw new Error("Please enter your company name.");
        const supabase = createClient();
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              ...(inviteToken ? {} : { workspace_name: workspace.trim() }),
            },
            emailRedirectTo: (() => {
              const callback = new URL("/auth/callback", window.location.origin);
              callback.searchParams.set(
                "next",
                inviteToken ? "/invite/accept?token=" + encodeURIComponent(inviteToken) : "/dashboard",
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
              ? "Your account has been created. Confirm your email, then open the invitation link to join your workspace."
              : logoFile
                ? "Your account has been created. Confirm your email using the link we sent. After signing in, open Settings to add your selected company logo."
                : "Your account has been created. Confirm your email using the link we sent, then sign in to open your company workspace.",
          });
        } else {
          if (!inviteToken && logoFile && data.user?.id) {
            try {
              await uploadLogoIfPossible(supabase, data.user.id);
            } catch {
              // The company logo can still be added later in Workspace Settings.
            }
          }
          window.location.assign(inviteToken ? "/invite/accept?token=" + encodeURIComponent(inviteToken) : "/dashboard");
        }
      } else {
        const supabase = createClient();
        const { error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (error) throw error;
        window.location.assign(inviteToken ? "/invite/accept?token=" + encodeURIComponent(inviteToken) : "/dashboard");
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
            <BrandMark variant="full" width={220} className="brand-logo-full" />
          </span>
        </div>
        <div className="auth-copy salespilot-intro">
          <div className="eyebrow">THE SMARTER SALES WORKSPACE</div>
          <h1>Turn better follow-ups into better sales.</h1>
          <p>Keep your leads, deals, quotations and customer follow-ups moving in one clear workspace.</p>
        </div>
        <div className="auth-footnote">Built for growing teams and practical day-to-day selling.</div>
      </section>

      <section className="auth-panel">
        <div className="auth-card salespilot-auth-card">
          <Link href="/" className="text-btn" style={{ display: "inline-block", marginBottom: 15, paddingLeft: 0 }}>← Back to home</Link>
          <div className="eyebrow">YOUR BUSINESS, IN CONTROL</div>
          <h2>{inviteToken ? (mode === "signin" ? "Sign in to accept invite" : "Join a workspace") : mode === "signin" ? "Sign in to Narwhal" : "Create your workspace"}</h2>
          <p className="subtle">
            {inviteToken
              ? "You have a secure invitation to join a business workspace. Use the email address the invitation was sent to."
              : mode === "signin"
                ? "Enter your account details to manage leads, deals and follow-ups."
                : "Set up your account in a few simple steps. Your progress is shown below."}
          </p>

          {mode === "signup" && (
            <div aria-label={"Registration step " + step + " of " + totalSteps} style={{ display: "grid", gridTemplateColumns: "repeat(" + totalSteps + ", minmax(0, 1fr))", gap: 8, margin: "20px 0 22px" }}>
              {stepLabels.map((label, index) => {
                const number = index + 1;
                const active = step === number;
                const complete = step > number;
                return <div key={label}>
                  <div style={{ height: 5, borderRadius: 99, background: complete || active ? "#5578df" : "#e8edf5", marginBottom: 8 }} />
                  <span style={{ fontSize: 11, fontWeight: active ? 700 : 500, color: active ? "#263b68" : "#8994a8" }}>{number}. {label}</span>
                </div>;
              })}
            </div>
          )}

          {message && (
            <div className={message.kind === "error" ? "error-note" : "success-note"} role={message.kind === "error" ? "alert" : "status"}>
              {message.text}
            </div>
          )}

          <form onSubmit={mode === "signup" && step < totalSteps ? (event) => { event.preventDefault(); continueSignup(); } : submit} autoComplete="on">
            {mode === "signup" && step === 1 && (
              <>
                <div className="field">
                  <label htmlFor="auth-full-name">FULL NAME</label>
                  <input id="auth-full-name" name="full_name" autoComplete="name" value={fullName} onChange={e => setFullName(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="auth-email">EMAIL ADDRESS</label>
                  <input id="auth-email" name="email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={email} onChange={e => setEmail(e.target.value)} required />
                </div>
                <button className="primary-btn full" type="submit">Continue</button>
              </>
            )}

            {mode === "signup" && step === 2 && (
              <>
                <div className="field">
                  <label htmlFor="auth-password">CREATE PASSWORD</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input id="auth-password" name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required style={{ flex: 1, minWidth: 0 }} />
                    <button type="button" className="text-btn" onClick={() => setShowPassword(value => !value)}>{showPassword ? "Hide" : "Show"}</button>
                  </div>
                  <span className="subtle" style={{ display: "block", marginTop: 6, fontSize: 12 }}>At least 8 characters, including a letter and a number.</span>
                </div>
                <div className="field">
                  <label htmlFor="auth-confirm-password">CONFIRM PASSWORD</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input id="auth-confirm-password" name="confirm_password" type={showConfirmPassword ? "text" : "password"} autoComplete="new-password" minLength={8} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required style={{ flex: 1, minWidth: 0 }} />
                    <button type="button" className="text-btn" onClick={() => setShowConfirmPassword(value => !value)}>{showConfirmPassword ? "Hide" : "Show"}</button>
                  </div>
                </div>
                {inviteToken ? (
                  <button className="primary-btn full" type="submit" disabled={busy}>{busy ? "Creating account..." : "Create account & accept invitation"}</button>
                ) : (
                  <button className="primary-btn full" type="submit">Continue</button>
                )}
              </>
            )}

            {mode === "signup" && step === 3 && (
              <>
                <div className="field">
                  <label htmlFor="auth-workspace">COMPANY / BUSINESS NAME</label>
                  <input id="auth-workspace" name="workspace_name" autoComplete="organization" value={workspace} onChange={e => setWorkspace(e.target.value)} placeholder="e.g. Acme Trading" required />
                </div>
                <div className="field">
                  <label htmlFor="auth-company-logo">COMPANY LOGO <span style={{ color: "#8994a8", fontWeight: 400 }}>(optional)</span></label>
                  <input id="auth-company-logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseLogo} />
                  <span className="subtle" style={{ display: "block", marginTop: 6, fontSize: 12 }}>PNG, JPG or WebP · Maximum 1 MB.</span>
                  {logoPreview && <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12 }}>
                    <img src={logoPreview} alt="Company logo preview" style={{ width: 64, height: 64, objectFit: "contain", borderRadius: 12, border: "1px solid #e5eaf2", padding: 6, background: "#fff" }} />
                    <span className="subtle" style={{ fontSize: 12 }}>{logoFile?.name}</span>
                    <button type="button" className="text-btn" onClick={() => { setLogoFile(null); setLogoPreview(""); }}>Remove</button>
                  </div>}
                </div>
                <div className="readonly-note" style={{ marginBottom: 14 }}>You can update your company name and branding later in Workspace Settings.</div>
                <button className="primary-btn full" type="submit" disabled={busy}>{busy ? "Creating your workspace..." : "Create workspace"}</button>
              </>
            )}

            {mode === "signin" && (
              <>
                <div className="field">
                  <label htmlFor="auth-email">EMAIL ADDRESS</label>
                  <input id="auth-email" name="email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={email} onChange={e => setEmail(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="auth-password">PASSWORD</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input id="auth-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required style={{ flex: 1, minWidth: 0 }} />
                    <button type="button" className="text-btn" onClick={() => setShowPassword(value => !value)}>{showPassword ? "Hide" : "Show"}</button>
                  </div>
                </div>
                <button className="primary-btn full" type="submit" disabled={busy}>{busy ? "Please wait..." : "Sign in"}</button>
                <div className="forgot-password-row" style={{ textAlign: "right", marginTop: 8 }}>
                  <button type="button" className="text-btn forgot-password-btn" onClick={sendPasswordReset} disabled={resetBusy}>{resetBusy ? "Sending reset link..." : "Forgot password?"}</button>
                </div>
              </>
            )}
          </form>

          {mode === "signup" && step > 1 && (
            <button type="button" className="text-btn" style={{ marginTop: 14 }} onClick={() => { setStep(current => Math.max(1, current - 1)); setMessage(null); }}>← Back</button>
          )}

          <div className="auth-switch">
            {mode === "signin" ? "New to Narwhal?" : "Already have an account?"}
            <button type="button" className="text-btn" onClick={() => changeMode(mode === "signin" ? "signup" : "signin")}>
              {mode === "signin" ? "Create an account" : "Sign in"}
            </button>
          </div>
          {mode === "signin" && (
            <div className="guest-entry">
              <div>
                <strong>Explore the updated Narwhal preview</strong>
                <span>Try the workspace with fictional sample data.</span>
              </div>
              <Link className="guest-link" href="/demo">Open preview</Link>
            </div>
          )}
          <div className="auth-legal">Your account is secured through Supabase authentication.</div>
        </div>
      </section>
    </main>
  );
}
