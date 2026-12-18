import Link from "next/link";
import { invitationError, invitationToken } from "./recovery";
import SwitchAccount from "./switch-account";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type PageProps = {
  searchParams: Promise<{ token?: string | string[] }>;
};

export default async function AcceptInvitationPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const token = invitationToken(params.token);

  if (!token) {
    return (
      <main className="auth-panel">
        <section className="auth-card">
          <h2>Invitation link not valid</h2>
          <p className="subtle">This invitation link is missing or malformed. Ask the workspace owner to generate a new link.</p>
          <Link className="primary-btn" href="/">Return to SalesPilot</Link>
        </section>
      </main>
    );
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/?invite=" + encodeURIComponent(token));
  }

  const { error } = await supabase.rpc("accept_workspace_invitation", { invite_token: token });

  if (error) {
    return (
      <main className="auth-panel">
        <section className="auth-card">
          <div className="eyebrow">NARWHAL WORKSPACE INVITATION</div>
          <h2>We couldn’t accept this invitation</h2>
          <p className="subtle">{invitationError(error)}</p>
          <p className="subtle">Check that you signed in with the email address the invitation was sent to. Invitation links expire after seven days and can only be used once.</p>
          <SwitchAccount token={token} />
        </section>
      </main>
    );
  }

  redirect("/dashboard");
}
