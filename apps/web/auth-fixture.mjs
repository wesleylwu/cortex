import { createServer } from "node:http";

const users = new Map(
  ["ada", "ben", "lee", "guest"].map((id, index) => [
    id,
    {
      id: `11111111-1111-4111-8111-11111111111${index}`,
      email: id + "@example.org",
      user_metadata: {},
    },
  ]),
);
createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST,GET,PUT,OPTIONS");
  res.setHeader("Content-Type", "application/json");
  function send(value, status = 200) {
    res.statusCode = status;
    res.end(JSON.stringify(value));
  }
  if (req.method === "OPTIONS" || url.pathname === "/") return send({});
  let raw = "";
  for await (const chunk of req) raw += chunk;
  const body = JSON.parse(raw || "{}");
  if (
    url.pathname === "/auth/v1/otp" &&
    body.create_user === false &&
    body.code_challenge &&
    body.email.endsWith("@example.org")
  )
    return send({});
  if (
    url.pathname === "/auth/v1/authorize" &&
    url.searchParams.get("provider") === "google" &&
    url.searchParams.has("code_challenge")
  ) {
    res.writeHead(302, { Location: "http://127.0.0.1:3181/account?code=ada" });
    return res.end();
  }
  if (
    url.pathname === "/auth/v1/token" &&
    body.code_verifier &&
    users.has(body.auth_code)
  ) {
    return send({
      access_token: body.auth_code,
      refresh_token: "refresh",
      expires_in: 3600,
      token_type: "bearer",
      user: users.get(body.auth_code),
    });
  }
  if (
    req.headers.apikey === "secret-test-key" &&
    url.pathname.startsWith("/auth/v1/admin/users/")
  ) {
    const id = url.pathname.split("/").pop();
    for (const [token, user] of users) {
      if (user.id !== id) continue;
      if (req.method === "GET") return send(user);
      if (req.method === "DELETE") {
        users.delete(token);
        return send({});
      }
    }
    return send({ message: "Missing user" }, 404);
  }
  const user = users.get(req.headers.authorization?.slice(7));
  if (user && url.pathname === "/auth/v1/logout") return send({});
  if (user && url.pathname === "/auth/v1/user" && req.method === "PUT")
    user.user_metadata = body.data;
  if (url.pathname === "/auth/v1/user" && user) return send(user);
  send({ message: "Unauthorized" }, 401);
}).listen(3182, "127.0.0.1");
