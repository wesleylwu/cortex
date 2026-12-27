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
import {
  rememberAuthTarget,
  restoreAuthTarget,
  pendingDestination,
  enterWorkspace,
  signInRoute,
  visit,
} from "../routes";
import { Dialog } from "radix-ui";
import { Library } from "../library";
import { ActionDialogs, useActionDialog } from "../action-dialog";
import { Button } from "../button";

type Profile = { name: string; school: string; term: string };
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
      if (code) {
        restoreAuthTarget();
        client.auth.exchangeCodeForSession(code).then(({ error }) => {
          if (error) setMessage(expired);
        });
      } else setMessage(expired);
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
        signInRoute(false);
        setLibrary(false);
      }
      if (event === "INITIAL_SESSION" && !session) signInRoute(true);
      if (session) setMessage("");
      setToken(session?.access_token ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const [library, setLibrary] = useState(false);
  useEffect(() => {
    if (!library) document.documentElement.dataset.theme = "system";
  }, [library]);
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
                  rememberAuthTarget();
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
                  rememberAuthTarget();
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
  const [settings, showSettings] = useState(false);
  const [saving, setSaving] = useState(false);
  async function remove() {
    if (
      !(await confirmAction({
        title: "Delete account?",
        warning:
          "Delete your account and saved library permanently? This cannot be undone.",
        submit: "Delete permanently",
      }))
    )
      return;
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
      if (
        account.profile ||
        pendingDestination() ||
        location.pathname !== "/account"
      ) {
        enterWorkspace();
        setLibrary(true);
      }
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
        enterWorkspace();
        setLibrary(true);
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
      visit(data.quick ? "/guides/" + encodeURIComponent(draft.id) : "/create");
      showSettings(false);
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

  async function save(profile: Profile, next: string) {
    if (!account || saving) return;
    setSaving(true);
    setError("");
    try {
      const { error } = await auth.auth.updateUser({
        data: { cortex: profile },
      });
      if (error) throw error;
      const updated = { ...account, profile };
      localStorage.setItem(
        "verified-account",
        JSON.stringify({ key: await sessionKey(token), account: updated }),
      );
      setAccount(updated);
      showSettings(false);
      if (!library) {
        enterWorkspace(next);
        setLibrary(true);
      }
    } catch {
      setError("Could not save setup. Try again.");
    } finally {
      setSaving(false);
    }
  }
  const alert = error && <p role="alert">{error}</p>;
  if (!account) return alert || <p>Checking pilot access…</p>;
  if (!library)
    return (
      <>
        {alert}
        <Setup save={save} saving={saving} />
        <Button variant="secondary" onClick={leave}>
          Sign out
        </Button>
      </>
    );
  return (
    <>
      {!settings && alert}
      <Library
        key={incoming?.draft?.id ?? incoming?.id}
        settings={() => showSettings(true)}
        name={account.profile?.name || ""}
        incoming={incoming}
        token={token}
        owner={account.id}
        email={account.email}
        syncStatus={syncStatus}
        signOut={leave}
      />
      <Dialog.Root open={settings} onOpenChange={showSettings}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content className="modal">
            <Dialog.Title>Account settings</Dialog.Title>
            <Dialog.Description>{account.email}</Dialog.Description>
            {alert}
            <Setup profile={account.profile} save={save} saving={saving} />
            <Button variant="danger" onClick={remove}>
              Delete account
            </Button>
            <Dialog.Close asChild>
              <Button variant="secondary">Close</Button>
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

function Setup({
  save,
  profile,
  saving,
}: {
  save: (profile: Profile, next: string) => void;
  profile?: Profile | null;
  saving: boolean;
}) {
  const editing = profile !== undefined;
  const [canvas, connect] = useState(false);
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const field = (key: string) => String(data.get(key) ?? "").trim();
        save(
          { name: field("name"), school: field("school"), term: field("term") },
          field("next") || "/home",
        );
      }}
    >
      {!editing && (
        <>
          <svg
            aria-hidden="true"
            viewBox="0 0 96 64"
            style={{ width: 96, height: 64 }}
          >
            <rect
              x="10"
              y="14"
              width="65"
              height="44"
              rx="8"
              fill="#c9c0fc"
              transform="rotate(-9 42 36)"
            />
            <rect x="20" y="16" width="64" height="44" rx="8" fill="#ffd4ce" />
            <path
              d="M32 31h40M32 40h24M32 49h30"
              stroke="#99383c"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M78 0l4 10 10 4-10 4-4 10-4-10-10-4 10-4z"
              fill="#f6bc54"
            />
          </svg>
          <h1>Welcome to Cortex</h1>
          <p>Personalize your workspace. All fields are optional.</p>
        </>
      )}
      {(
        [
          ["name", "Preferred name"],
          ["school", "School"],
          ["term", "Academic term"],
        ] as const
      ).map(([key, label]) => (
        <label key={key}>
          {label}
          <input
            className="block w-full border rounded-lg p-3"
            name={key}
            defaultValue={profile?.[key]}
            maxLength={key === "school" ? 120 : 80}
          />
        </label>
      ))}
      {!editing && (
        <>
          <label>
            Start with
            <select
              className="block w-full"
              name="next"
              onChange={(e) =>
                connect(e.target.value === "/home?connect=canvas")
              }
            >
              <option value="/home">Explore dashboard</option>
              <option value="/create">Create study guide</option>
              <option value="/home?connect=canvas">Connect Canvas</option>
            </select>
          </label>
          {canvas && (
            <p>
              Keep this tab open. In Chrome, open a UCR Canvas Modules page,
              choose Study with Cortex and select Connect account in the
              extension.
            </p>
          )}
        </>
      )}
      <Button disabled={saving}>
        {saving ? "Saving…" : editing ? "Save changes" : "Save and continue"}
      </Button>
      {!editing && (
        <Button
          disabled={saving}
          type="button"
          variant="secondary"
          onClick={() => save({ name: "", school: "", term: "" }, "/home")}
        >
          Skip setup
        </Button>
      )}
    </form>
  );
}
