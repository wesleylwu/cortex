import { createClient } from "@supabase/supabase-js";

export async function pilot(request: Request) {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return new Response(null, { status: 401 });
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const {
    data: { user },
  } = await client.auth.getUser(token);
  if (!user) return new Response(null, { status: 401 });
  if (
    !process.env.CORTEX_PILOT_IDS?.split(",")
      .map((id) => id.trim())
      .includes(user.id)
  )
    return new Response(null, { status: 403 });
  return user;
}
