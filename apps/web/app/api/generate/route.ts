import { GET as account } from "../account/route";

export async function POST(request: Request) {
  const pilot = await account(request);
  if (!pilot.ok) return pilot;
  const secret = process.env.CORTEX_WEB_SECRET;
  if (!secret) return new Response(null, { status: 503 });
  const port = process.env.CORTEX_API_PORT ?? "8000";
  if (!/^\d+$/.test(port)) return new Response(null, { status: 503 });
  try {
    const result = await fetch("http://127.0.0.1:" + port + "/web/generate", {
      method: "POST",
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + secret,
      },
      body: await request.text(),
      signal: AbortSignal.timeout(75000),
    });
    return new Response(result.ok ? result.body : null, {
      status: result.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
