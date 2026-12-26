import { createServer } from "node:http";

import pilots from "./pilot-fixture.json" with { type: "json" };
const users = new Map(
  Object.entries({
    ...pilots,
    guest: "11111111-1111-4111-8111-111111111113",
  }).map(([name, id]) => [
    name,
    { id, email: name + "@example.org", user_metadata: {} },
  ]),
);
const inbox = new Map();
const libraries = new Map();
const codes = new Map();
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
  if (url.pathname === "/inbox")
    return send(inbox.get(url.searchParams.get("email")) ?? null);
  const redirect = url.searchParams.get("redirect_to");
  function callback(id) {
    const code = crypto.randomUUID();
    codes.set(code, id);
    return redirect + "?code=" + code;
  }
  let raw = "";
  for await (const chunk of req) raw += chunk;
  const body = JSON.parse(raw || "{}");
  if (
    url.pathname === "/rest/v1/rpc/study_library" &&
    req.headers.apikey === "secret-test-key"
  ) {
    const { student, expected, replacement } = body;
    // Local-only tests share Ada and run concurrently with separate libraries.
    if (student === pilots.ada)
      return send({ message: "Storage unavailable" }, 503);
    const row = libraries.get(student) ?? { revision: 0, library: null };
    if (replacement) {
      if (row.revision !== expected) return send(null);
      libraries.set(student, {
        revision: row.revision + 1,
        library: replacement,
      });
    }
    return send(libraries.get(student) ?? row);
  }
  if (
    url.pathname === "/auth/v1/otp" &&
    body.create_user === false &&
    body.code_challenge &&
    redirect &&
    users.get(body.email.split("@")[0])?.email === body.email
  ) {
    inbox.set(body.email, callback(body.email.split("@")[0]));
    return send({});
  }
  if (
    url.pathname === "/auth/v1/authorize" &&
    url.searchParams.get("provider") === "google" &&
    redirect &&
    url.searchParams.has("code_challenge")
  ) {
    res.writeHead(302, { Location: callback("ada") });
    return res.end();
  }
  if (
    url.pathname === "/auth/v1/token" &&
    body.code_verifier &&
    codes.has(body.auth_code)
  ) {
    const token = codes.get(body.auth_code);
    codes.delete(body.auth_code);
    return send({
      access_token: token,
      refresh_token: "refresh",
      expires_in: 3600,
      token_type: "bearer",
      user: users.get(token),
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
        libraries.delete(id);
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
