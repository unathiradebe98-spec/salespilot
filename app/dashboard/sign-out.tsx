"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function SignOut() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const { error: failure } = await createClient().auth.signOut();
      if (failure) throw failure;
      window.location.href = "/";
    } catch {
      // The provider did not confirm logout. Do not pretend the user is signed
      // out or change the scope of the requested logout.
      setError("Sign-out could not be confirmed. Your session may still be active. Try again.");
      setBusy(false);
      lock.current = false;
    }
  }

  return (
    <>
      <button className="logout" onClick={signOut} disabled={busy}>
        {busy ? "Signing out…" : "Sign out"}
      </button>
      {error && <span role="alert">{error}</span>}
    </>
  );
}
