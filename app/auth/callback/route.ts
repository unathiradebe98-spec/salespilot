import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const requestedNext = searchParams.get("next");
  const next =
    requestedNext &&
    (/^\/dashboard(?:\/pilot)?$/.test(requestedNext) ||
      /^\/invite\/accept\?token=[a-f0-9-]+$/i.test(requestedNext) ||
      requestedNext === "/reset-password")
      ? requestedNext
      : "/dashboard/pilot";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return NextResponse.redirect(new URL(next, origin));
    }
  }

  return NextResponse.redirect(new URL("/?authError=invalid-link", origin));
}
