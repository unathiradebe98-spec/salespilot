import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const redirect = (path: string) => {
    const out = NextResponse.redirect(new URL(path, request.url));
    response.cookies.getAll().forEach((c) => out.cookies.set(c));
    out.headers.set("Cache-Control", "private, no-store");
    return out;
  };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (request.nextUrl.pathname.startsWith("/preview/") || request.nextUrl.pathname === "/pilot-privacy" ||
      ["/manifest.webmanifest", "/sp-offline-worker.js", "/sp-offline.html"].includes(request.nextUrl.pathname)) return response;
  if (!url || !key)
    return request.nextUrl.pathname.startsWith("/dashboard")
      ? NextResponse.redirect(new URL("/preview/index.html", request.url))
      : response;
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(items) {
        items.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        items.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  if (path.startsWith("/dashboard") && !user) return redirect("/");
  if (path === "/" && user) {
    const invite = request.nextUrl.searchParams.get("invite");
    if (invite)
      return redirect("/invite/accept?token=" + encodeURIComponent(invite));
    return redirect("/dashboard/pilot");
  }
  // Never let a shared cache serve an authenticated page or auth flow.
  if (path.startsWith("/dashboard") || path === "/" || path === "/ui" ||
      path.startsWith("/auth/") || path.startsWith("/invite/") || path === "/reset-password" ||
      path.startsWith("/api/")) response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
