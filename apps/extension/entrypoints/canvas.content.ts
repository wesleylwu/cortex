import { browser } from "wxt/browser";
import {
  channel,
  defaults,
  type Command,
  type SelectionState,
  type Settings,
} from "../canvas/panel";
import { defineContentScript } from "wxt/utils/define-content-script";
import { linkedMaterials } from "../canvas/linkedMaterials";
import { readModules, type Resource } from "../canvas/modules";
import "../canvas/controls.css";

export default defineContentScript({
  matches: ["https://elearn.ucr.edu/courses/*/modules*"],
  main(ctx) {
    const course =
      location.pathname.match(/^\/courses\/(\d+)\/modules\/?$/)?.[1] ?? "";
    if (!course) return;
    let active = false;
    const selected = new Set<string>();
    const toolbar = document.createElement("div");
    toolbar.id = "cortex-toolbar";
    toolbar.setAttribute("role", "group");
    toolbar.setAttribute("aria-label", "Cortex study materials");
    const toggle = document.createElement("button");
    toggle.type = "button";
    const all = document.createElement("label");
    const count = document.createElement("span");
    count.setAttribute("role", "status");
    const clear = document.createElement("button");
    clear.type = "button";
    clear.textContent = "Clear";
    const skipped = new Set<string>();
    const listeners = new Set<() => void>();
    function publish() {
      for (const notify of listeners) notify();
    }
    let settings = defaults();
    const linked = linkedMaterials(
      course,
      (key) => {
        skipped.add(key);
        selected.delete(key);
        refresh();
      },
      publish,
    );
    const reopen = document.createElement("button");
    reopen.type = "button";
    reopen.textContent = "Open panel";
    function openPanel() {
      if (!browser.runtime?.sendMessage) return;
      browser.runtime
        .sendMessage({ type: "open-panel" })
        .then((ok) => {
          reopen.textContent = ok ? "Open panel" : "Retry opening panel";
        })
        .catch(() => {
          reopen.textContent = "Reload Canvas";
        });
    }
    reopen.onclick = openPanel;
    toolbar.append(toggle, reopen, all, count, clear, linked.panel);
    browser.runtime?.onConnect?.addListener((port) => {
      if (port.name !== channel) return;
      let previous = "";
      function notify() {
        const state: SelectionState = {
          course,
          active,
          items: active ? linked.items() : [],
        };
        const value = JSON.stringify(state);
        if (value === previous) return;
        previous = value;
        port.postMessage({ state });
      }
      port.onMessage.addListener(
        (cmd: Command | { type: "settings"; settings: Settings }) => {
          if (cmd.type === "settings") {
            settings = cmd.settings;
            return;
          }
          if (!active) return;
          if (cmd.type === "remove") selected.delete(cmd.id);
          if (cmd.type === "clear") selected.clear();
          if (cmd.type === "retry") linked.remove(cmd.id);
          if (cmd.type === "include") linked.include(cmd.key, cmd.included);
          refresh();
        },
      );
      port.onDisconnect.addListener(() => listeners.delete(notify));
      listeners.add(notify);
      port.postMessage({ settings });
      notify();
    });

    const controls = new Map<Element, HTMLInputElement>();
    function checkbox(target: HTMLElement, keys: string[], name: string) {
      let box = controls.get(target);
      if (!box) {
        box = document.createElement("input");
        box.type = "checkbox";
        box.className = "cortex-select";
        box.onclick = (e) => e.stopPropagation();
        box.onkeydown = (e) => e.stopPropagation();
        controls.set(target, box);
      }
      box.setAttribute("aria-label", name);
      const n = keys.filter((k) => selected.has(k)).length;
      box.checked = n > 0 && n === keys.length;
      box.indeterminate = n > 0 && n < keys.length;
      box.disabled = !keys.length;
      box.onchange = () => {
        for (const key of keys)
          if (box.checked) selected.add(key);
          else selected.delete(key);
        refresh();
      };
      if (target === all) {
        if (!all.contains(box)) all.replaceChildren(box, "Select all loaded");
      } else if (box.nextSibling !== target) target.before(box);
    }
    function refresh() {
      observer.disconnect();
      const root =
        document.getElementById("content") ??
        document.querySelector<HTMLElement>("main");
      const sameCourse =
        location.pathname.replace(/\/$/, "") ===
        "/courses/" + course + "/modules";
      const needed = new Set<Element>();
      if (root && sameCourse) {
        // Canvas can replace a subtree with a copy containing inert controls.
        const owned = new Set(controls.values());
        for (const box of root.querySelectorAll<HTMLInputElement>(
          "input.cortex-select",
        ))
          if (!owned.has(box)) box.remove();
        for (const copy of root.querySelectorAll("#cortex-toolbar"))
          if (copy !== toolbar) copy.remove();
        if (toolbar.parentElement !== root) root.prepend(toolbar);
        toggle.textContent = active ? "Exit study mode" : "Study with Cortex";
        toggle.setAttribute("aria-pressed", String(active));
        reopen.hidden =
          linked.panel.hidden =
          all.hidden =
          count.hidden =
          clear.hidden =
            !active;
        if (active) {
          const keys = new Set<string>();
          const resources: Resource[] = [];
          for (const group of readModules(root, course)) {
            const items = group.items.filter((item) => !skipped.has(item.key));
            if (!items.length) continue;
            const groupKeys = items.map((item) => item.key);
            const heading =
              group.heading.closest<HTMLElement>('button,a,[role="button"]') ??
              group.heading;
            needed.add(heading);
            checkbox(heading, groupKeys, "Select module " + group.name);
            for (const item of items) {
              keys.add(item.key);
              if (selected.has(item.key)) resources.push(item);
              needed.add(item.anchor);
              checkbox(item.anchor, [item.key], "Select " + item.title);
            }
          }
          linked.sync(resources);
          needed.add(all);
          checkbox(all, [...keys], "Select all loaded resources");
          count.textContent = keys.size
            ? selected.size + " selected"
            : "No loaded resources yet. Try expanding a module.";
          clear.disabled = !selected.size;
        }
      } else {
        toolbar.remove();
      }
      for (const [target, box] of controls)
        if (!needed.has(target)) {
          box.remove();
          controls.delete(target);
        }
      observe();
      publish();
    }
    toggle.onclick = () => {
      active = !active;
      if (active) openPanel();
      refresh();
    };
    clear.onclick = () => {
      selected.clear();
      refresh();
    };
    let frame = 0;
    const observer = new MutationObserver(() => {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          refresh();
        });
    });
    function observe() {
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["href", "aria-disabled", "target", "data-new-tab"],
      });
    }
    ctx.onInvalidated(() => {
      linked.sync([]);
      cancelAnimationFrame(frame);
      observer.disconnect();
      toolbar.remove();
      controls.forEach((box) => box.remove());
    });
    refresh();
  },
});
