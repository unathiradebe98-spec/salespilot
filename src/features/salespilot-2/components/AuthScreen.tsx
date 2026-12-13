import { useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AppIcon } from "./AppIcon";
import { BrandMark } from "./BrandMark";
import type { UserProfile } from "../types/crm";
import { POPOVER_TRANSITION, VIEW_TRANSITION } from "../utils/motion";
import {
  deriveProfileFromEmail,
  formatEmailInput,
  toSmartTitleCase,
} from "../utils/smartInput";

interface AuthScreenProps {
  onAuthenticated: (profile: UserProfile) => void;
  onEnterDemo: () => void;
}

export function AuthScreen({ onAuthenticated, onEnterDemo }: AuthScreenProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [workspace, setWorkspace] = useState("");
  const [fullNameTouched, setFullNameTouched] = useState(false);
  const [workspaceTouched, setWorkspaceTouched] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function handleEmailChange(nextEmail: string) {
    setEmail(nextEmail);
    if (mode === "signup") {
      const { contactSuggestion, businessSuggestion } =
        deriveProfileFromEmail(nextEmail);
      if (!fullNameTouched && contactSuggestion) {
        setFullName(contactSuggestion);
      }
      if (!workspaceTouched && businessSuggestion) {
        setWorkspace(businessSuggestion);
      }
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const trimmedEmail = formatEmailInput(email);
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Please enter a valid work email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    const derived = deriveProfileFromEmail(trimmedEmail);
    const resolvedName =
      toSmartTitleCase(fullName) ||
      derived.contactSuggestion ||
      trimmedEmail.split("@")[0].replace(/[._]/g, " ");
    const resolvedWorkspace =
      toSmartTitleCase(workspace) || derived.businessSuggestion;

    if (mode === "signup" && (!resolvedName || !resolvedWorkspace)) {
      setError(
        "Please provide both your full name and business workspace name."
      );
      return;
    }

    setBusy(true);
    window.setTimeout(() => {
      setBusy(false);
      onAuthenticated({
        name: resolvedName,
        email: trimmedEmail,
        organizationName:
          mode === "signup"
            ? resolvedWorkspace
            : derived.businessSuggestion || "Northstar Hospitality Group",
        role: "Sales Lead",
        isDemo: false,
      });
    }, 180);
  }

  return (
    <main className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-white">
      <section className="hidden lg:flex flex-col justify-between p-14 xl:p-20 bg-gradient-to-br from-slate-900 via-blue-950 to-blue-800 text-white relative overflow-hidden">
        <div
          className="absolute -right-40 top-24 w-[520px] h-[520px] rounded-full border border-white/10 pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -right-24 top-40 w-[360px] h-[360px] rounded-full border border-white/10 pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-3.5">
          <BrandMark size={40} />
          <div>
            <div className="font-display text-lg font-bold tracking-tight text-white">
              SalesPilot
            </div>
            <div className="text-xs font-medium tracking-wider uppercase text-blue-200">
              Business Sales Workspace
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-xl space-y-6 my-12">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-300">
            Revenue operations
          </p>
          <h1 className="font-display text-4xl xl:text-5xl font-bold leading-[1.1] tracking-tight text-white">
            Turn every customer conversation into closed revenue.
          </h1>
          <p className="text-base leading-relaxed text-blue-100/90 max-w-lg">
            Track hot, warm, and cold prospects, manage follow-up tasks, issue
            quotations, and monitor your ZAR pipeline in one focused workspace.
          </p>

          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-white/15">
            <div>
              <div className="font-display text-2xl font-bold tabular-nums">
                5 stages
              </div>
              <div className="text-xs text-blue-200 mt-1">
                Visual deal pipeline
              </div>
            </div>
            <div>
              <div className="font-display text-2xl font-bold tabular-nums">
                ZAR
              </div>
              <div className="text-xs text-blue-200 mt-1">
                Native quote tracking
              </div>
            </div>
            <div>
              <div className="font-display text-2xl font-bold tabular-nums">
                12 views
              </div>
              <div className="text-xs text-blue-200 mt-1">
                Unified team workflow
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2.5 text-xs text-blue-200/80">
          <AppIcon name="secure" size={15} />
          <span>Workspace-isolated CRM · Multi-tenant row security</span>
        </div>
      </section>

      <section className="flex items-center justify-center p-8 sm:p-12 lg:p-16 bg-slate-50/40">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={VIEW_TRANSITION}
          className="w-full max-w-md space-y-8"
        >
          <div className="flex lg:hidden items-center gap-3">
            <BrandMark size={36} />
            <span className="font-display text-lg font-bold text-slate-900">
              SalesPilot
            </span>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={POPOVER_TRANSITION}
              className="space-y-2.5"
            >
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                {mode === "signin"
                  ? "Sign in to SalesPilot"
                  : "Create your workspace"}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {mode === "signin"
                  ? "Enter your workspace credentials to manage leads, deals, and follow-ups."
                  : "Enter your work email and we'll pre-fill your name and workspace automatically."}
              </p>
            </motion.div>
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {error && (
              <motion.div
                key="auth-error"
                role="alert"
                initial={{ opacity: 0, y: -6, height: 0 }}
                animate={{ opacity: 1, y: 0, height: "auto" }}
                exit={{ opacity: 0, y: -4, height: 0 }}
                transition={POPOVER_TRANSITION}
                className="overflow-hidden"
              >
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div className="space-y-2">
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-slate-700"
              >
                Work email
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => handleEmailChange(e.target.value)}
                onBlur={() => setEmail((v) => formatEmailInput(v))}
                placeholder="you@company.co.za"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <AnimatePresence initial={false}>
              {mode === "signup" && (
                <motion.div
                  key="signup-fields"
                  initial={{ opacity: 0, height: 0, y: -4 }}
                  animate={{ opacity: 1, height: "auto", y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -4 }}
                  transition={VIEW_TRANSITION}
                  className="overflow-hidden"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-0.5">
                    <div className="space-y-2">
                      <label
                        htmlFor="auth-full-name"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Full name
                      </label>
                      <input
                        id="auth-full-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        required
                        value={fullName}
                        onChange={(e) => {
                          setFullNameTouched(true);
                          setFullName(e.target.value);
                        }}
                        onBlur={() =>
                          setFullName((v) => toSmartTitleCase(v))
                        }
                        placeholder="Thabo Mokoena"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-2">
                      <label
                        htmlFor="auth-workspace"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Workspace name
                      </label>
                      <input
                        id="auth-workspace"
                        name="organization"
                        type="text"
                        autoComplete="organization"
                        required
                        value={workspace}
                        onChange={(e) => {
                          setWorkspaceTouched(true);
                          setWorkspace(e.target.value);
                        }}
                        onBlur={() =>
                          setWorkspace((v) => toSmartTitleCase(v))
                        }
                        placeholder="Northstar Group"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              <input
                id="auth-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={
                  mode === "signin" ? "current-password" : "new-password"
                }
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              {busy
                ? "Please wait..."
                : mode === "signin"
                ? "Sign in"
                : "Create workspace"}
            </button>
          </form>

          <div className="text-center text-sm text-slate-600">
            {mode === "signin" ? "New to SalesPilot?" : "Already have an account?"}{" "}
            <button
              type="button"
              onClick={() => {
                const nextMode = mode === "signin" ? "signup" : "signin";
                setMode(nextMode);
                setError("");
                if (nextMode === "signup" && email) {
                  const derived = deriveProfileFromEmail(email);
                  if (!fullNameTouched && derived.contactSuggestion) {
                    setFullName(derived.contactSuggestion);
                  }
                  if (!workspaceTouched && derived.businessSuggestion) {
                    setWorkspace(derived.businessSuggestion);
                  }
                }
              }}
              className="font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              {mode === "signin" ? "Create an account" : "Sign in"}
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 flex items-center justify-between gap-4 shadow-xs">
            <div className="space-y-1">
              <strong className="block text-sm font-semibold text-slate-900">
                Explore without signing up
              </strong>
              <span className="block text-xs text-slate-500">
                Preview the interactive CRM with sample ZAR hospitality data.
              </span>
            </div>
            <button
              type="button"
              onClick={onEnterDemo}
              className="whitespace-nowrap shrink-0 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Open guest demo
            </button>
          </div>
        </motion.div>
      </section>
    </main>
  );
}
