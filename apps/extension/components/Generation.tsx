import React, { useEffect, useRef, useState } from "react";
import type { Settings } from "../canvas/panel";
import type { Result } from "../extraction/sources";
import { createGuide, inputs, openGuide } from "./generate";
import { Sparkles } from "lucide-react";

export function Generation({
  results,
  settings,
  course,
  practice,
}: {
  results: Result[];
  settings: Settings;
  course: string;
  practice: boolean;
}) {
  const [ai, setAI] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [partial, setPartial] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const task = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => task.current?.abort(), []);
  const parts = inputs(results);
  const gaps = results.some(
    (r) => r.issue || r.passages.some((p) => p.warning),
  );
  const safe =
    practice && parts.every((p) => /^(notes|reading|slides):\d+$/.test(p.key));
  if (!parts.length) return null;
  async function run() {
    const controller = new AbortController();
    task.current = controller;
    setRunning(true);
    setError("");
    try {
      const guide = await createGuide(
        parts,
        settings,
        course,
        ai,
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
      {safe && (
        <label>
          Generation mode
          <select
            disabled={running}
            value={ai ? "ai" : "local"}
            onChange={(e) => {
              setAI(e.target.value === "ai");
              setConfirm(false);
              setError("");
            }}
          >
            <option value="local">Offline outline · Free</option>
            <option value="ai">Gemini · Practice course</option>
          </select>
        </label>
      )}
      {ai ? (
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
              onChange={(e) => setConfirm(e.target.checked)}
            />
            Send this practice request to Gemini
          </label>
        </>
      ) : (
        <p>
          Offline mode selects excerpts by detail level and instruction keywords
          in source order. No AI or server needed. Gemini is limited to bundled
          samples.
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
          disabled={(ai && !confirm) || (gaps && !partial)}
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
