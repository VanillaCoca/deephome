import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { isLang } from "@/src/i18n";

export async function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const productionAliases = [
    "deephome.vercel.app",
    "deephome-vanillacocas-projects.vercel.app",
    "deephome-git-main-vanillacocas-projects.vercel.app",
    process.env.VERCEL_URL,
  ];
  // Supabase sends production email callbacks to this origin. Starting the
  // session here also keeps the PKCE verifier and saved-list cookies together.
  if (process.env.VERCEL_ENV === "production" && productionAliases.includes(url.hostname) && url.hostname !== "app.deephome.ca") {
    url.hostname = "app.deephome.ca";
    url.protocol = "https:";
    url.port = "";
    return NextResponse.redirect(url, 308);
  }
  if (url.pathname === "/" && url.searchParams.has("code")) {
    url.pathname = "/auth/callback";
    return NextResponse.redirect(url);
  }
  // The website hands its language over in the address. It becomes the reader's choice and leaves the address.
  const lang = url.searchParams.get("lang");
  if (lang) {
    url.searchParams.delete("lang");
    const response = NextResponse.redirect(url);
    if (isLang(lang)) response.cookies.set("lang", lang, { path: "/", maxAge: 31_536_000, sameSite: "lax" });
    return response;
  }
  return await updateSession(request);
}

export const config = {
  matcher: [
    // 除静态资源与图片外的所有路径
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
