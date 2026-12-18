"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { switchInvitationAccount } from "./recovery";

export default function SwitchAccount({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function switchAccount() {
    setBusy(true);
    setFailed(false);
    try {
      const auth = createClient().auth;
      await switchInvitationAccount(token, () => auth.signOut({ scope: "local" }), (path) => window.location.assign(path));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="primary-btn" disabled={busy} onClick={switchAccount}>
        {busy ? "Signing out…" : "Switch account"}
      </button>
      {failed && <p role="alert">Couldn’t sign out. Try again.</p>}
    </>
  );
}
