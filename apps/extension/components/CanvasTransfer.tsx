import React, { useState } from "react";
import { browser } from "wxt/browser";
import type { Result } from "../extraction/types";
import type { Settings } from "../canvas/panel";
import { canvasLink, type Transfer } from "../canvas/transfer";
import { inputs, hasOmissions, exceedsLimit } from "./composition";

import { accountURL } from "../canvas/account";

async function verify() {
  const tabs = (await browser.tabs.query({ currentWindow: true })).filter(
    ({ url }) => {
      if (!url) return false;
      const page = new URL(url);
      return (
        url === accountURL ||
        (page.origin === new URL(accountURL).origin &&
          /^\/(home|library|courses(\/[^/]+)?|create|guides\/[^/]+)$/.test(
            page.pathname,
          ))
      );
    },
  );
  const tabId = tabs[0]?.id;
  if (tabs.length !== 1 || tabId === undefined) throw Error();
  const [reply] = await browser.scripting.executeScript({
    target: { tabId },
    world: "MAIN",
    args: [tabs[0].url!],
    func: async (url: string) =>
      location.href === url ? await window.cortexAccount?.() : undefined,
  });
  if (!reply?.result || !reply.documentId) throw Error();
  return {
    ...reply.result,
    url: tabs[0].url!,
    tabId,
    documentId: reply.documentId,
  };
}

export function CanvasTransfer({
  course,
  settings,
  results,
}: {
  course: string;
  settings: Settings;
  results: Result[];
}) {
  const [account, connect] = useState<Awaited<ReturnType<typeof verify>>>();
  const [message, notify] = useState("");
  const [busy, run] = useState(false);
  const [accepted, accept] = useState(false);
  const parts = inputs(results);
  const chars = parts.reduce((n, p) => n + p.text.length, 0);
  const gaps = hasOmissions(results);
  const oversized = exceedsLimit(chars, parts.length);
  async function send(action: "connect" | "outline" | "review") {
    run(true);
    notify("");
    try {
      const target = await verify();
      if (action === "connect") {
        connect(target);
        return;
      }
      if (
        !account ||
        target.id !== account.id ||
        target.session !== account.session ||
        target.documentId !== account.documentId
      )
        throw Error();
      const data: Transfer = {
        courseId: course,
        settings,
        quick: action === "outline",
        materials: results.map(({ source, passages, issue }) => ({
          name: source.title,
          url: canvasLink(source.href, course),
          passages,
          issue,
        })),
      };
      const [reply] = await browser.scripting.executeScript({
        target: { tabId: target.tabId, documentIds: [target.documentId] },
        world: "MAIN",
        args: [target.url, target.session, data],
        func: async (url: string, session: string, selection: Transfer) =>
          location.href === url &&
          (await window.receiveCanvas?.(session, selection)),
      });
      if (!reply?.result) throw Error();
      connect(undefined);
      accept(false);
      await browser.tabs.update(target.tabId, { active: true });
    } catch {
      notify(
        "Could not verify or transfer. Keep one signed-in Cortex account tab open and reconnect.",
      );
    } finally {
      run(false);
    }
  }
  return (
    <div className="generation">
      <h2>Create a study guide</h2>
      <p>
        {parts.length} included · {chars} characters · approximately{" "}
        {Math.ceil(chars / 4)} text tokens
      </p>
      {!account ? (
        <>
          <p>
            Sign in on Cortex and return here. Connection checks your account
            without sending materials.
          </p>
          <button disabled={busy} onClick={() => send("connect")}>
            Connect account
          </button>
        </>
      ) : (
        <>
          <p>
            Transfer locally to {account.email}. Gemini requires separate
            approval on Cortex.
          </p>
          <button
            disabled={busy}
            onClick={() => {
              accept(false);
              connect(undefined);
              notify("");
            }}
          >
            Disconnect
          </button>
          {oversized && (
            <p>
              Continue on Cortex to narrow your selection to 30 pages and 60,000
              characters.
            </p>
          )}
          {gaps && (
            <label>
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => accept(e.target.checked)}
              />
              Accept omissions for quick creation
            </label>
          )}
          <button
            disabled={busy || !chars || oversized || (gaps && !accepted)}
            onClick={() => send("outline")}
          >
            Create offline outline
          </button>
          <button disabled={busy} onClick={() => send("review")}>
            Continue on Cortex
          </button>
        </>
      )}
      {message && <p role="alert">{message}</p>}
    </div>
  );
}
