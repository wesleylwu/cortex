"use client";
import { cacheReader, sessionKey } from "./offline";
import { clearLibrary } from "../library-store";
import { synchronize } from "../sync";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";
import {
  privateDraftKeys,
  prepareCanvas,
  quickOutline,
  type CanvasDraft,
} from "../creator";
import { Library } from "../library";
import { ActionDialogs, useActionDialog } from "../action-dialog";
import { Button } from "../button";

type Profile = { school: string; term: string };
type Account = { id: string; email: string; profile: Profile | null };
let client: SupabaseClient | undefined;

export default function AccountPage() {
  const [auth, setAuth] = useState<SupabaseClient>();
  const [token, setToken] = useState<string | null>();
  const [message, setMessage] = useState("");
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) {
      setMessage("Pilot sign-in is not configured.");
      return;
    }
    client ??= createClient(url, key, {
      auth: { flowType: "pkce", detectSessionInUrl: false },
    });
    const params = new URLSearchParams(location.search);
    const code = params.get("code");
    const expired = "This link expired or is invalid. Please sign in again.";
    if (
      code ||
      params.has("error") ||
      new URLSearchParams(location.hash.slice(1)).has("error")
    ) {
      history.replaceState(null, "", "/account");
      if (code)
        client.auth.exchangeCodeForSession(code).then(({ error }) => {
          if (error) setMessage(expired);
        });
      else setMessage(expired);
    }
    setAuth(client);
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        const cached = localStorage.getItem("verified-account");
        localStorage.removeItem("verified-account");
        if (cached) {
          const owner = JSON.parse(cached).account.id;
          for (const key of privateDraftKeys(owner))
            localStorage.removeItem(key);
          void clearLibrary(owner);
        }
        setLibrary(false);
      }
      setToken(session?.access_token ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const [library, setLibrary] = useState(false);
  const browsing = library && !!token;
  return (
    <main className={browsing ? "max-w-none! p-0!" : "max-w-lg! pt-[10vh]!"}>
      {!browsing && (
        <a href="/" className="text-xl font-bold">
          cortex
        </a>
      )}
      <div
        className={browsing ? undefined : "account-card mt-6 p-6 grid gap-5"}
      >
        {message && <p role="status">{message}</p>}
        {auth &&
          (token === undefined ? (
            <p>Checking your session…</p>
          ) : token ? (
            <ActionDialogs key={token}>
              <Workspace
                library={library}
                setLibrary={setLibrary}
                token={token}
                auth={auth}
                notify={setMessage}
              />
            </ActionDialogs>
          ) : (
            <>
              <h1>Sign in to Cortex</h1>
              <p>Private pilot · Use your invited email address.</p>
              <Button
                onClick={async () => {
                  const { error } = await auth.auth.signInWithOAuth({
                    provider: "google",
                    options: { redirectTo: location.origin + "/account" },
                  });
                  if (error) setMessage("Google sign-in failed. Try again.");
                }}
              >
                Continue with Google
              </Button>
              <form
                className="grid gap-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const email = String(
                    new FormData(e.currentTarget).get("email"),
                  ).trim();
                  const { error } = await auth.auth.signInWithOtp({
                    email,
                    options: {
                      shouldCreateUser: false,
                      emailRedirectTo: location.origin + "/account",
                    },
                  });
                  setMessage(
                    error
                      ? "Could not send a link. Check your invitation and try again."
                      : "Check your email and open the link in this browser.",
                  );
                }}
              >
                <label>
                  Email address
                  <input
                    className="block w-full border rounded-lg p-3"
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                  />
                </label>
                <Button variant="secondary">Send magic link</Button>
              </form>
            </>
          ))}
      </div>
      {!browsing && (
        <a href="/" className="inline-block mt-5 underline">
          Explore the separate sample workspace
        </a>
      )}
    </main>
  );
}

function Workspace({
  token,
  auth,
  notify,
  library,
  setLibrary,
}: {
  library: boolean;
  setLibrary: (open: boolean) => void;
  token: string;
  auth: SupabaseClient;
  notify: (message: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  async function remove() {
    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        headers: { Authorization: "Bearer " + token },
      });
      if (!response.ok) throw Error();
      setAccount(undefined);
      notify("Your account was deleted.");
      await signOut();
    } catch {
      setError("Could not confirm deletion. Reload to check your account.");
    }
  }
  const [account, setAccount] = useState<Account>();
  const [syncStatus, setSyncStatus] = useState("");
  const connection = useRef<ReturnType<typeof synchronize> | undefined>(
    undefined,
  );
  useEffect(() => {
    if (!account) return;
    const active = synchronize(account.id, token, setSyncStatus);
    connection.current = active;
    return () => {
      connection.current = undefined;
      active.stop();
    };
  }, [account, token]);
  const [error, setError] = useState("");
  const { confirmAction } = useActionDialog();
  async function leave() {
    const synced = await connection.current?.flush().catch(() => false);
    if (
      (synced === false || (account && privateDraftKeys(account.id).length)) &&
      !(await confirmAction({
        title: "Sign out?",
        warning:
          "Signing out discards offline outlines, local drafts, pending job recovery data and any unsynced changes on this device.",
        submit: "Discard and sign out",
      }))
    )
      return;
    await signOut();
  }
  async function signOut() {
    const { error } = await auth.auth.signOut({ scope: "local" });
    if (error) setError("Sign-out failed. Reconnect and try again.");
  }
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const response = await fetch("/api/account", {
        headers: { Authorization: "Bearer " + token },
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (response.status === 403 || response.status === 401) {
        notify(
          response.status === 403
            ? "This account is not invited to the pilot."
            : "Session expired. Sign in again.",
        );
        await signOut();
        return;
      }
      if (!response.ok) throw Error();
      const account = await response.json();
      const key = await sessionKey(token);
      if (controller.signal.aborted) return;
      setAccount(account);
      localStorage.setItem(
        "verified-account",
        JSON.stringify({ key, account }),
      );
      cacheReader().catch(() => {
        if (!controller.signal.aborted)
          setError("Offline restart unavailable. Check browser storage.");
      });
    }
    load().catch(async () => {
      const cached = JSON.parse(
        localStorage.getItem("verified-account") ?? "null",
      );
      if (
        !navigator.onLine &&
        cached?.key === (await sessionKey(token)) &&
        !controller.signal.aborted
      ) {
        setAccount(cached.account);
        return;
      }
      if (!controller.signal.aborted)
        setError("Could not load your account. Reload to retry.");
    });
    window.addEventListener(
      "online",
      () => load().catch(() => setError("Could not verify your account.")),
      { signal: controller.signal },
    );
    return () => controller.abort();
  }, [token]);
  const [incoming, receive] = useState<{ draft?: CanvasDraft; id: string }>();
  useEffect(() => {
    if (!account) return;
    const session = crypto.randomUUID();
    let active = true;
    window.cortexAccount = async () => {
      const response = await fetch("/api/account", {
        headers: { Authorization: "Bearer " + token },
        cache: "no-store",
      });
      if (!response.ok) return;
      const { id, email } = await response.json();
      const current = await auth.auth.getSession();
      if (
        active &&
        id === account.id &&
        current.data.session?.access_token === token
      )
        return { id, email, session };
    };
    window.receiveCanvas = async (expected, data) => {
      if (!active || session !== expected) return false;
      const draft = await prepareCanvas(data);
      if (!active) return false;
      if (data.quick) await quickOutline(account.id, draft);
      if (!active) return false;
      receive(data.quick ? { id: draft.id } : { draft, id: "" });
      setLibrary(true);
      return true;
    };
    return () => {
      active = false;
      delete window.cortexAccount;
      delete window.receiveCanvas;
    };
  }, [account, token, auth, setLibrary]);
  async function save(profile: Profile) {
    const { error } = await auth.auth.updateUser({ data: { cortex: profile } });
    if (error) setError("Could not save setup. Try again.");
    else if (account) setAccount({ ...account, profile });
  }
  if (account && library)
    return (
      <>
        {error && <p role="alert">{error}</p>}
        <Library
          key={incoming?.draft?.id ?? incoming?.id}
          back={() => {
            receive(undefined);
            setLibrary(false);
          }}
          incoming={incoming}
          token={token}
          owner={account.id}
          email={account.email}
          syncStatus={syncStatus}
          signOut={leave}
        />
      </>
    );
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {!account && !error && <p>Checking pilot access…</p>}
      {account && (
        <>
          <p className="break-all">{account.email}</p>
          <small>{syncStatus}</small>
          <Button onClick={() => setLibrary(true)}>Open library</Button>
          {account.profile ? (
            <>
              <h1>Get started</h1>
              <p>
                {[account.profile.school, account.profile.term]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <section>
                <h3>Start with a PDF</h3>
                <p>
                  Open your library and choose Create study guide to select PDFs
                  or paste notes. No extension is needed.
                </p>
              </section>
              <section>
                <h3>Set up Chrome</h3>
                <p>
                  Install the Cortex extension in Chrome. On your UCR Canvas
                  Modules page, choose Study with Cortex and select materials.
                  Open the side panel to review your selection.
                </p>
              </section>
            </>
          ) : (
            <Setup save={save} />
          )}
        </>
      )}
      <Button variant="secondary" onClick={leave}>
        Sign out
      </Button>
      {account &&
        (confirming ? (
          <section className="grid gap-3">
            <p>
              Delete {account.email} and its saved library permanently? This
              cannot be undone.
            </p>
            <Button variant="danger" onClick={remove}>
              Delete permanently
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </section>
        ) : (
          <Button variant="secondary" onClick={() => setConfirming(true)}>
            Delete account
          </Button>
        ))}
    </>
  );
}

function Setup({ save }: { save: (profile: Profile) => void }) {
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        save({
          school: String(data.get("school")).trim(),
          term: String(data.get("term")).trim(),
        });
      }}
    >
      <h1>Welcome to Cortex</h1>
      <p>Both fields are optional.</p>
      <label>
        School
        <input
          className="block w-full border rounded-lg p-3"
          name="school"
          maxLength={120}
        />
      </label>
      <label>
        Academic term
        <input
          className="block w-full border rounded-lg p-3"
          name="term"
          maxLength={80}
        />
      </label>
      <Button>Save and continue</Button>
      <Button
        type="button"
        variant="secondary"
        onClick={() => save({ school: "", term: "" })}
      >
        Skip setup
      </Button>
    </form>
  );
}
