import React, { useEffect, useRef, useState } from "react";
import { accountURL } from "../canvas/account";
import type { Settings } from "../canvas/panel";
import type { Result } from "../extraction/sources";
import { createGuide, openGuide } from "./generate";
import { reviewSelection } from "./selection-review";
import { Sparkles } from "lucide-react";

export function Generation({
  results,
  settings,
  course,
  practice,
  pdfMode,
}: {
  results: Result[];
  settings: Settings;
  course: string;
  practice: boolean;
  pdfMode: boolean;
}) {
  const [ai, setAI] = useState(false);
  const [approval, approve] = useState<string>();
  const [excluded, setExcluded] = useState<string[]>([]);
  const fingerprint = JSON.stringify([settings, excluded]);
  useEffect(() => approve(undefined), [fingerprint]);
  const confirm = approval === fingerprint;
  function reset() {
    approve(undefined);
    setPartial(false);
    setError("");
  }
  const [partial, setPartial] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const task = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => task.current?.abort(), []);
  const { parts: readable } = reviewSelection(results);
  const parts =
    pdfMode && ai
      ? readable.filter(
          (p) => !excluded.includes(p.key) && p.text.trim().length >= 8,
        )
      : readable;
  const chars = parts.reduce((n, p) => n + p.text.length, 0);
  const tooLarge = pdfMode && ai && (parts.length > 30 || chars > 60000);
  const omitted = readable.length - parts.length;
  const gaps =
    omitted > 0 ||
    results.some((r) => r.issue || r.passages.some((p) => p.warning));
  const safe =
    practice && parts.every((p) => /^(notes|reading|slides):\d+$/.test(p.key));
  if (!readable.length) return null;
  async function run() {
    if (ai && (!confirm || (!safe && !pdfMode) || tooLarge || !parts.length))
      return;
    if (gaps && !partial) return;
    approve(undefined);
    const controller = new AbortController();
    task.current = controller;
    setRunning(true);
    setError("");
    try {
      const guide = await createGuide(
        parts,
        settings,
        course,
        ai ? (pdfMode ? "pdf" : "practice") : "offline",
        controller.signal,
      );
      if (!controller.signal.aborted) await openGuide(guide);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e instanceof Error ? e.message : "Could not create the guide.",
        );
    } finally {
      if (!controller.signal.aborted) setRunning(false);
    }
  }
  return (
    <div className="generation">
      <h2>Create a study guide</h2>
      {!accountURL.startsWith("https://") && (safe || pdfMode) && (
        <label>
          Generation mode
          <select
            disabled={running}
            value={ai ? "ai" : "local"}
            onChange={(e) => {
              setAI(e.target.value === "ai");
              reset();
              setError("");
            }}
          >
            <option value="local">Offline outline · Free</option>
            <option value="ai">
              Gemini · {pdfMode ? "Public PDFs" : "Practice course"}
            </option>
          </select>
        </label>
      )}
      {ai && pdfMode ? (
        <>
          <h3>Review before sending</h3>
          <p>
            Choose only public or synthetic text. Keep private coursework,
            personal information and confidential content offline.
          </p>
          <p>
            Google Gemini receives the checked text, document and page numbers,
            settings and instructions through your local Cortex API. PDF files,
            filenames and paths stay in Chrome. Text inside a page may include
            identifying details.
          </p>
          <p>
            Cortex keeps the guide in Chrome session storage and does not save
            request bodies on the API. Google may retain and review free-tier
            data to improve products. Paid projects may incur charges.{" "}
            <a
              href="https://ai.google.dev/gemini-api/terms"
              target="_blank"
              rel="noreferrer"
            >
              Google terms ↗
            </a>
          </p>
          <details>
            <summary>Settings and instructions</summary>
            <pre>{JSON.stringify(settings, null, 2)}</pre>
          </details>
          <div className="pdf-review">
            {readable.map((p) => (
              <div key={p.key}>
                <label>
                  <input
                    type="checkbox"
                    disabled={running || p.text.trim().length < 8}
                    checked={
                      p.text.trim().length >= 8 && !excluded.includes(p.key)
                    }
                    onChange={(e) => {
                      setExcluded(
                        e.target.checked
                          ? excluded.filter((k) => k !== p.key)
                          : [...excluded, p.key],
                      );
                      reset();
                    }}
                  />
                  {p.title} · {p.location}
                </label>
                {p.text.trim().length < 8 && (
                  <p>Too little text for a verifiable quote.</p>
                )}
                <details>
                  <summary>Review text</summary>
                  <pre>{p.text}</pre>
                </details>
              </div>
            ))}
          </div>
          <p role="status">
            {parts.length} pages · {chars.toLocaleString()} characters selected.{" "}
            {omitted > 0 && omitted + " pages excluded."}
          </p>
          {tooLarge && (
            <p role="alert">
              Select at most 30 pages and 60,000 characters per request. Nothing
              has been sent.
            </p>
          )}
          <label>
            <input
              type="checkbox"
              disabled={running || tooLarge || !parts.length}
              checked={confirm}
              onChange={(e) =>
                approve(e.target.checked ? fingerprint : undefined)
              }
            />
            I confirm this text and my instructions are public or synthetic and
            can be sent to Gemini.
          </label>
        </>
      ) : ai ? (
        <>
          <p>
            Start the local API with pnpm gemini. It sends the selected sample
            passages, settings and instructions to Google. Free-tier data may be
            reviewed or used to improve products. A paid project may incur
            charges. Use a free-tier key and keep instructions non-sensitive.
          </p>
          <label>
            <input
              type="checkbox"
              checked={confirm}
              onChange={(e) =>
                approve(e.target.checked ? fingerprint : undefined)
              }
            />
            Send this practice request to Gemini
          </label>
        </>
      ) : (
        <p>
          Offline mode selects excerpts by detail level and instruction keywords
          in source order. No AI or server needed.
        </p>
      )}
      {gaps && (
        <label>
          <input
            type="checkbox"
            checked={partial}
            onChange={(e) => setPartial(e.target.checked)}
          />
          Continue with readable text only
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      {running ? (
        <button
          className="extract"
          onClick={() => {
            task.current?.abort();
            setRunning(false);
          }}
        >
          Cancel · Generating…
        </button>
      ) : (
        <button
          className="extract"
          disabled={
            tooLarge || !parts.length || (ai && !confirm) || (gaps && !partial)
          }
          onClick={run}
        >
          <Sparkles />
          {ai ? "Generate with Gemini" : "Create offline outline"}
        </button>
      )}
      <p>Opens in the reader. Guides last until Chrome closes.</p>
    </div>
  );
}
