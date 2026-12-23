import React from "react";
import { FileText, Settings2, X, Layers } from "lucide-react";
import {
  options,
  templates,
  defaults,
  type Settings,
  type Command,
  type SelectionState,
} from "../canvas/panel";

import { Extraction } from "./Extraction";
import { sources } from "../extraction/sources";

interface Props {
  selection: SelectionState;
  settings: Settings;
  onChange: (value: Settings) => void;
  onCommand: (cmd: Command) => void;
}
export function ResourceSelection({
  selection: { course, items },
  settings,
  onChange,
  onCommand,
}: Props) {
  const list = sources(course, items);
  const children = new Set(
    items.flatMap((item) =>
      item.children.filter((c) => c.included).map((c) => c.key),
    ),
  );
  return (
    <>
      <section aria-label="Selected materials">
        <small>UCR · COURSE {course}</small>
        <div className="row">
          <h1>
            Materials <span>{items.length}</span>
          </h1>
          {!!items.length && (
            <button onClick={() => onCommand({ type: "clear" })}>
              Clear all
            </button>
          )}
        </div>
        {items.length === 0 ? (
          <div className="empty">
            <Layers />
            <p>
              Check a module or resource in Canvas. Your selections will appear
              here.
            </p>
          </div>
        ) : (
          <div className="list">
            {items.map((item) => (
              <article key={item.id}>
                <div className="row">
                  <FileText />
                  <strong>{item.title}</strong>
                  <button
                    aria-label={"Remove " + item.title}
                    onClick={() => onCommand({ type: "remove", id: item.id })}
                  >
                    <X />
                  </button>
                </div>
                {item.checking && (
                  <p role="status">Checking embedded materials…</p>
                )}
                {item.issue && (
                  <p>
                    {item.issue}{" "}
                    <button
                      onClick={() => onCommand({ type: "retry", id: item.id })}
                    >
                      Retry
                    </button>
                  </p>
                )}
                {!!item.children.length && (
                  <details open>
                    <summary>
                      Embedded materials ({item.children.length})
                    </summary>
                    {item.children.map((c) => (
                      <label key={c.key}>
                        <input
                          type="checkbox"
                          checked={c.included}
                          onChange={(e) =>
                            onCommand({
                              type: "include",
                              key: c.key,
                              included: e.target.checked,
                            })
                          }
                        />
                        {c.label}
                      </label>
                    ))}
                  </details>
                )}
              </article>
            ))}
          </div>
        )}
        {!!children.size && (
          <p role="status">
            {children.size} unique embedded{" "}
            {children.size === 1 ? "item" : "items"} included
          </p>
        )}
      </section>
      <GuideSettings settings={settings} onChange={onChange} />
      {!!items.length && (
        <Extraction
          key={JSON.stringify(
            items.map((i) => [i.id, i.checking, i.issue, i.children]),
          )}
          list={list}
          settings={settings}
          course={"UCR · " + course}
          busy={items.some((i) => i.checking)}
        />
      )}
    </>
  );
}
export function GuideSettings({
  settings,
  onChange,
}: Pick<Props, "settings" | "onChange">) {
  function change(fields: Partial<Settings>) {
    onChange({ ...settings, ...fields });
  }
  return (
    <section>
      <h2>Study guide</h2>
      <label>
        Template
        <select
          value={settings.template}
          onChange={(e) => {
            const template = e.target.value;
            change(
              template === "Custom"
                ? { template }
                : {
                    ...defaults(template),
                    instructions: settings.instructions,
                    supplemental: settings.supplemental,
                  },
            );
          }}
        >
          {templates.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label>
        Study instructions
        <textarea
          rows={3}
          maxLength={1500}
          value={settings.instructions}
          onChange={(e) => change({ instructions: e.target.value })}
          placeholder="Focus on what I need for the midterm…"
        />
      </label>
      <details className="settings">
        <summary>
          <Settings2 /> Guide settings
        </summary>
        <label>
          Detail level
          <select
            value={settings.depth}
            onChange={(e) => change({ depth: e.target.value })}
          >
            {["Concise", "Standard", "Detailed"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Organize by
          <select
            value={settings.order}
            onChange={(e) => change({ order: e.target.value })}
          >
            <option>Topic</option>
            <option>Course order</option>
          </select>
        </label>
        <fieldset>
          <legend>Include</legend>
          {options.map((t) => (
            <label key={t}>
              <input
                type="checkbox"
                checked={settings.include.includes(t)}
                onChange={(e) =>
                  change({
                    include: e.target.checked
                      ? [...settings.include, t]
                      : settings.include.filter((x) => x !== t),
                  })
                }
              />
              {t}
            </label>
          ))}
        </fieldset>
        <label>
          <input
            type="checkbox"
            checked={settings.supplemental}
            onChange={(e) => change({ supplemental: e.target.checked })}
          />
          Allow additional AI explanations
        </label>
      </details>
    </section>
  );
}
