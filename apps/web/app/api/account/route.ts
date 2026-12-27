import { createClient } from "@supabase/supabase-js";
import { pilot } from "../pilot";
async function account(request: Request) {
  const user = await pilot(request);
  if (user instanceof Response) return user;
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
          ? {
              name: typeof profile.name === "string" ? profile.name : "",
              school: profile.school,
              term: profile.term,
            }
          : null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export { account as GET, account as DELETE };
