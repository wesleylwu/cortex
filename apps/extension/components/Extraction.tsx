import React, { useRef, useState, useEffect } from "react";
import { browser } from "wxt/browser";
import { FileSearch } from "lucide-react";
import {
  extract,
  originsFor,
  type Result,
  type Source,
} from "../extraction/sources";

import { CanvasTransfer } from "./CanvasTransfer";
import { Generation } from "./Generation";
import type { Settings } from "../canvas/panel";
export function Extraction({
  list,
  busy,
  settings,
  course,
  pdfMode = false,
  practice = false,
}: {
  list: Source[];
  busy: boolean;
  settings: Settings;
  course: string;
  pdfMode?: boolean;
  practice?: boolean;
}) {
  const [results, setResults] = useState<Result[]>([]);
  const [status, setStatus] = useState("");
  const [running, setRunning] = useState(false);
  const current = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => current.current?.abort(), []);
  async function run() {
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    setResults([]);
    setRunning(true);
    const origins = originsFor(list);
    try {
      setStatus("Checking access…");
      const allowed =
        !origins.length ||
        (await browser.permissions.request({ origins }).catch(() => false));
      for (const [index, source] of list.entries()) {
        if (signal.aborted) return;
        setStatus(
          "Reading " +
            (index + 1) +
            " of " +
            list.length +
            " · " +
            source.title,
        );
        const google = ["slides", "document"].includes(source.kind);
        const result: Result =
          !allowed && google && !source.issue
            ? { source, passages: [], issue: "Google access was not granted." }
            : await extract(source, signal);
        if (signal.aborted) return;
        setResults((old) => [...old, result]);
      }
      setStatus("");
    } catch {
      if (!signal.aborted)
        setStatus(
          "Extraction interrupted. Retry to check the remaining sources.",
        );
    } finally {
      if (!signal.aborted) setRunning(false);
    }
  }
  const readable = results.filter((r) => !r.issue).length;
  return (
    <section className="extraction">
      <h2>Content preview</h2>
      <p>
        Text only, processed in Chrome. Check diagrams and scanned pages in the
        original. Extraction stays local.
      </p>
      {list.some(
        (s) => !s.localFile && (s.kind === "slides" || s.kind === "document"),
      ) && (
        <p>
          Included Google embeds use Google’s PDF export and may require site
          access.
        </p>
      )}
      {running ? (
        <button
          className="extract"
          onClick={() => {
            current.current?.abort();
            setRunning(false);
            setStatus("Canceled. Preview is incomplete.");
          }}
        >
          Cancel extraction
        </button>
      ) : (
        <button
          className="extract"
          disabled={busy || !list.length}
          onClick={run}
        >
          <FileSearch />
          {busy
            ? "Checking materials…"
            : results.length
              ? "Extract again"
              : "Extract content"}
        </button>
      )}
      <p role="status">
        {status ||
          (results.length
            ? readable + " of " + list.length + " sources have readable text."
            : "")}
      </p>
      {results.map(({ source, passages, issue }) => (
        <details className="source" key={source.key} open={!!issue}>
          <summary>
            {source.title} ·{" "}
            {issue
              ? "Needs attention"
              : passages.length +
                " " +
                (source.kind === "slides" ? "slide" : "page") +
                (passages.length === 1 ? "" : "s")}
            {!issue && passages.some((p) => p.warning) ? " · Review" : ""}
          </summary>
          {issue && <p className="warning">{issue}</p>}
          {passages.map((p) => (
            <div key={p.location}>
              <strong>{p.location}</strong>
              {p.warning && <p className="warning">{p.warning}</p>}
              {p.text && <pre>{p.text}</pre>}
            </div>
          ))}
        </details>
      ))}
      {!running &&
        results.length === list.length &&
        (!practice && !pdfMode ? (
          <CanvasTransfer
            key={JSON.stringify(settings)}
            course={course}
            settings={settings}
            results={results}
          />
        ) : (
          <Generation
            results={results}
            settings={settings}
            course={course}
            practice={practice}
            pdfMode={pdfMode}
          />
        ))}
    </section>
  );
}
