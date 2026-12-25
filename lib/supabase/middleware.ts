import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_ANON_KEY, SUPABASE_URL, hasSupabase } from "./env";
import { within } from "./within";

// 刷新过期的 auth token，并把新 cookie 同时写回 request（给 RSC）和 response（给浏览器）。
// 注意：这里【不做】强制跳转 —— 搜索是公开的，登录只解锁收藏/历史。
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  if (!hasSupabase || !request.cookies.getAll().some(c => c.name.startsWith("sb-"))) return supabaseResponse; // 未配置或无会话 cookie → 直接放行

  const supabase = createServerClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => supabaseResponse.cookies.set(name, value, options));
      },
    },
  });

  // 必须调用：它会在需要时刷新会话。Supabase 不可达时 auth-js 会重试最多 30 秒，页面不等那么久。
  await within(supabase.auth.getUser());

  return supabaseResponse;
}
