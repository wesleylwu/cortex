import { GET as account } from "../account/route";

async function proxy(request: Request) {
  const pilot = await account(request);
  if (!pilot.ok) return pilot;
  const { id } = await pilot.json();
  const key = request.headers.get("x-job");
  const secret = process.env.CORTEX_WEB_SECRET;
  if (!secret) return new Response(null, { status: 503 });
  const port = process.env.CORTEX_API_PORT ?? "8000";
  if (!/^\d+$/.test(port)) return new Response(null, { status: 503 });
  try {
    const result = await fetch("http://127.0.0.1:" + port + "/web/generate", {
      method: request.method,
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + secret,
        "x-owner": id,
        ...(key ? { "x-job": key } : {}),
      },
      body: request.method === "POST" ? await request.text() : undefined,
      signal: AbortSignal.timeout(10000),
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

export { proxy as GET, proxy as POST, proxy as PATCH };
