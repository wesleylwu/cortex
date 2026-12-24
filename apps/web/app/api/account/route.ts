import { createClient } from "@supabase/supabase-js";

async function account(request: Request) {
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
  if (request.method === "DELETE") {
    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!secret) return new Response(null, { status: 503 });
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, secret, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await admin.auth.admin.deleteUser(user.id);
    return new Response(null, { status: error ? 502 : 204 });
  }
  const profile = user.user_metadata.cortex;
  return Response.json(
    {
      id: user.id,
      email: user.email,
      profile:
        typeof profile?.school === "string" && typeof profile.term === "string"
          ? { school: profile.school, term: profile.term }
          : null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export { account as GET, account as DELETE };
