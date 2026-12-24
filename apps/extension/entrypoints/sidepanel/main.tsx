import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { browser } from "wxt/browser";
import {
  channel,
  defaults,
  type SelectionState,
  type Settings,
  type Command,
} from "../../canvas/panel";
import { ResourceSelection } from "../../components/ResourceSelection";
import { accountURL } from "../../canvas/account";
import { Brand } from "../../components/Brand";
import "@fontsource-variable/inter";
import "./panel.css";

type Port = ReturnType<typeof browser.tabs.connect>;
function Panel() {
  const [selection, setSelection] = useState<SelectionState>();
  const [settings, setSettings] = useState(defaults());
  const [away, setAway] = useState(false);
  const [port, setPort] = useState<Port>();
  useEffect(() => {
    let current: Port | undefined;
    let canvasTab: number | undefined;
    let version = 0;
    async function connect() {
      const ticket = ++version;
      const [tab] = await browser.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (ticket !== version || tab?.id === undefined) return;
      // Keep the live Canvas document connected while the student signs in.
      if (!tab.url?.startsWith("https://elearn.ucr.edu/courses/")) {
        setAway(true);
        return;
      }
      setAway(false);
      if (current && tab.id === canvasTab) return;
      current?.disconnect();
      setPort(undefined);
      setSelection(undefined);
      canvasTab = tab.id;
      const next = browser.tabs.connect(tab.id, { name: channel, frameId: 0 });
      current = next;
      next.onMessage.addListener(
        (message: { settings?: Settings; state?: SelectionState }) => {
          if (next !== current) return;
          if (message.settings) setSettings(message.settings);
          if (message.state) {
            setSelection(message.state);
            setPort(next);
          }
        },
      );
      next.onDisconnect.addListener(() => {
        // Most tabs do not run the UCR content script.
        void browser.runtime.lastError;
        if (next === current) {
          current = undefined;
          setPort(undefined);
          setSelection(undefined);
        }
      });
    }
    const update = (
      id: number,
      info: { status?: string },
      tab: { active: boolean },
    ) => {
      if (tab.active && info.status === "complete") void connect();
    };
    browser.tabs.onActivated.addListener(connect);
    browser.tabs.onUpdated.addListener(update);
    void connect();
    return () => {
      version++;
      current?.disconnect();
      browser.tabs.onActivated.removeListener(connect);
      browser.tabs.onUpdated.removeListener(update);
    };
  }, []);
  function command(cmd: Command) {
    if (cmd.type === "include")
      setSelection(
        (old) =>
          old && {
            ...old,
            items: old.items.map((item) => ({
              ...item,
              children: item.children.map((child) =>
                child.key === cmd.key
                  ? { ...child, included: cmd.included }
                  : child,
              ),
            })),
          },
      );
    port?.postMessage(cmd);
  }
  function configure(value: Settings) {
    setSettings(value);
    port?.postMessage({ type: "settings", settings: value });
  }
  return (
    <main>
      <header>
        <Brand />
        <a href={accountURL} target="_blank" rel="noopener">
          Open Cortex ↗
        </a>
      </header>
      <div hidden={away}>
        {selection?.active && (
          <ResourceSelection
            key={selection.course}
            selection={selection}
            settings={settings}
            onCommand={command}
            onChange={configure}
          />
        )}
      </div>
      {(away || !selection?.active) && (
        <section>
          <h1>Start in Canvas</h1>
          <p>
            Open a UCR course’s Modules page and click <b>Study with Cortex</b>{" "}
            to select materials.
          </p>
        </section>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Panel />);
