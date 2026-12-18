const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function invitationToken(value?: string | string[]): string | null {
  return typeof value === "string" && idPattern.test(value) ? value : null;
}

export function invitationError(error: { code?: string; message: string }): string {
  if (error.code === "P0001") {
    switch (error.message) {
      case "This invitation link is invalid, expired, or already used":
        return "This link is no longer usable. Ask the workspace owner for a new invitation.";
      case "Sign in using the email address this invitation was sent to":
        return "Sign in with the invited email address to accept this invitation.";
      case "Confirm your email address before accepting this invitation":
        return "Confirm your email first, then reopen the invitation.";
      case "This account already belongs to a workspace. Use an account that has not joined another workspace":
        return "This account already belongs to a workspace. Check with the workspace owner before using another account.";
    }
  }
  return "The invitation couldn’t be checked right now. Try again. If it still fails, ask the workspace owner for help.";
}

export async function switchInvitationAccount(
  token: string,
  signOut: () => Promise<{ error: Error | null }>,
  navigate: (path: string) => void,
) {
  const { error } = await signOut();
  if (error) throw error;
  navigate("/?invite=" + encodeURIComponent(token) + "&mode=signin");
}

export function invitationEntry(params: URLSearchParams) {
  const all = params.getAll("invite");
  const token = all.length === 1 ? invitationToken(all[0]) : null;
  if (!token) return null;
  const mode = params.get("mode") === "signin" ? "signin" : "signup";
  return { token, mode } as const;
}
