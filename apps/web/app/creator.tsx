import {
  readFile,
  fingerprint,
  type ResourceReview,
  type DocumentRef,
} from "./materials";
import { GuideSettings } from "./guide-settings";
import type { Result } from "../../extension/extraction/types";
import { useEffect, useRef, useState } from "react";
import { defaults, type Settings } from "../../extension/canvas/panel";
import {
  CitationError,
  inputs,
  outline,
  verifiedSections,
} from "../../extension/components/composition";
import { saveGuide, type Course } from "./library-store";
import { courseLabel } from "./courses";
import { Button } from "./button";

type Draft = {
  files: DocumentRef[];
  excluded: string[];
  notes: string;
  settings: Settings;
  title: string;
};
function load(key: string): Draft {
  const raw = localStorage.getItem(key);
  return raw
    ? JSON.parse(raw)
    : {
        files: [],
        excluded: [],
        notes: "",
        settings: defaults(),
        title: "Study guide",
      };
}

type Props = {
  owner: string;
  token: string;
  courses: Course[];
  initial: string;
  close: (id?: string) => void;
};
export function Creator(props: Props) {
  const { courses, initial, owner } = props;
  const independent = courses.find(
    (c) => !c.canvas && c.name === "Independent study" && c.term === "Personal",
  );
  const [selected, select] = useState(
    courses.find((c) => c.id === initial)?.id ?? independent?.id ?? "",
  );
  const course = courses.find((c) => c.id === selected);
  const storageKey = JSON.stringify(["creation", owner, course?.id]);
  return (
    <div className="grid gap-4">
      <h2>Create study guide</h2>
      <label>
        Course{" "}
        <select
          value={course?.id ?? ""}
          onChange={(e) => select(e.target.value)}
        >
          {!independent && <option value="">Independent study</option>}
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {courseLabel(c)}
            </option>
          ))}
        </select>
      </label>
      <Editor
        key={storageKey}
        {...props}
        storageKey={storageKey}
        course={course}
      />
    </div>
  );
}

function Editor({
  owner,
  token,
  close,
  storageKey,
  course,
}: Props & { storageKey: string; course?: Course }) {
  const [draft, set] = useState(() => load(storageKey));
  const [error, fail] = useState("");
  const [busy, run] = useState(false);
  const [results, review] = useState<Record<string, ResourceReview>>({});
  const [ai, mode] = useState(false);
  const [omissionsAccepted, acceptOmissions] = useState(false);
  const [sendingApproved, approveSending] = useState(false);
  const controller = useRef(new AbortController());
  useEffect(() => {
    controller.current = new AbortController();
    return () => controller.current.abort();
  }, []);
  const { notes, settings, title, files, excluded } = draft;
  function reset() {
    approveSending(false);
    acceptOmissions(false);
  }
  async function add(list: File[], existing?: DocumentRef) {
    run(true);
    reset();
    const updated = [...files];
    const parsed = { ...results };
    try {
      for (const file of list) {
        const { ref, result } = await readFile(
          file,
          existing ?? { key: crypto.randomUUID(), name: file.name },
          controller.current.signal,
        );
        if (controller.current.signal.aborted) return;
        if (existing) updated[files.indexOf(existing)] = ref;
        else if (
          ref.fingerprint &&
          updated.some((file) => file.fingerprint === ref.fingerprint)
        )
          continue;
        else updated.push(ref);
        parsed[ref.key] = result;
      }
      review(parsed);
      edit({ files: updated });
    } finally {
      run(false);
    }
  }
  function edit(change: Partial<Draft>) {
    reset();
    const next = { ...draft, ...change };
    set(next);
    fail("");
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      fail("Draft could not be saved on this device.");
    }
  }
  const documents: Result[] = files.map((f, i) => ({
    ...results[f.key],
    source: {
      key: f.key,
      title: i + 1 + " · " + f.name,
      kind: "file",
      href: "",
    },
    passages: results[f.key]?.passages ?? [],
  }));
  const all = inputs([
    ...documents,
    {
      source: { key: "notes", title: "Pasted notes", kind: "page", href: "" },
      passages: [{ location: "Notes", text: notes.trim() }],
    },
  ]);
  const tooShort = (text: string) => ai && text.trim().length < 8;
  const parts = all.filter(
    (p) => !excluded.includes(p.key) && !tooShort(p.text),
  );
  const gaps =
    parts.length !== all.length ||
    documents.some(
      (d) =>
        !d.passages.length ||
        d.passages.some((p) => p.warning || !p.text.trim()),
    );
  const payload = JSON.stringify(
    {
      settings,
      pages: parts.map(({ document, page, text }) => ({
        document,
        page,
        text,
      })),
      consent: true,
      public_or_synthetic: true,
    },
    null,
    2,
  );
  const chars = parts.reduce((n, p) => n + p.text.length, 0);
  const oversized = chars > 60000 || parts.length > 30;
  const blocked =
    !chars ||
    oversized ||
    !title.trim() ||
    (gaps && !omissionsAccepted) ||
    (ai && !sendingApproved);
  async function save() {
    if (blocked || busy) return;
    approveSending(false);
    fail("");
    run(true);
    try {
      let sections;
      if (ai) {
        const response = await fetch("/api/generate", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: payload,
          redirect: "error",
          signal: controller.current.signal,
        });
        if (!response.ok) throw Error();
        sections = verifiedSections(await response.json(), parts, settings);
      } else sections = outline(parts, settings);
      const id = crypto.randomUUID();
      const notesHash = await fingerprint(
        new TextEncoder().encode(notes.trim()),
      );
      if (controller.current.signal.aborted) return;
      const blocks = sections.map((s) =>
        [
          s.title,
          s.text,
          s.supplement && "Supplemental context · " + s.supplement,
          s.practice?.question,
          s.practice?.answer,
        ]
          .filter(Boolean)
          .join("\n"),
      );
      const assigned = await saveGuide(owner, {
        id,
        title: title.trim(),
        courseId: course?.id,
        course: course?.name ?? "Independent study",
        term: course?.term ?? "Personal",
        created: Date.now(),
        progress: 0,
        versions: [
          {
            sections: blocks,
            content: blocks.join("\n\n"),
            citations: sections.flatMap((s, section) =>
              s.citations.map((c) => {
                const hash =
                  files.find((f) => f.key === c.source.id)?.fingerprint ??
                  notesHash;
                return {
                  section,
                  claim: ai ? s.text : s.title,
                  sourceId: c.source.id === "notes" ? id : c.source.id,
                  name: c.source.title,
                  revision: hash.slice(0, 12),
                  fingerprint: hash,
                  page: c.source.id === "notes" ? undefined : c.page,
                  excerpt: c.excerpt,
                };
              }),
            ),
          },
        ],
      });
      if (!course) {
        const key = JSON.stringify(["creation", owner, assigned]);
        try {
          localStorage.setItem(key, JSON.stringify(draft));
          localStorage.removeItem(storageKey);
        } catch {
          // Keep the original draft if storage is full.
        }
      }
      close(id);
    } catch (error) {
      fail(
        error instanceof CitationError
          ? "Generation failed. " + error.message
          : ai
            ? "Generation failed. Review the selection and try again or save offline."
            : "Could not save guide. Check storage and retry.",
      );
    } finally {
      run(false);
    }
  }
  return (
    <fieldset
      disabled={busy}
      className="grid gap-4 min-w-0 [&_input[type=checkbox]]:w-auto [&_button:disabled]:opacity-50 [&_input[type=file]]:max-w-full"
    >
      <label>
        Guide title{" "}
        <input
          value={title}
          onChange={(e) => edit({ title: e.target.value })}
        />
      </label>
      <p>Drafts stay on this device. Reconnect PDFs after leaving this page.</p>
      <label>
        Choose PDFs{" "}
        <input
          type="file"
          multiple
          accept=".pdf,application/pdf"
          onChange={(e) => {
            void add(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </label>
      {files.map((f, i) => {
        const result = results[f.key];
        return (
          <section key={f.key} className="grid gap-2 border rounded-xl p-4">
            <div className="flex justify-between">
              <strong>
                {i + 1} · {f.name}
              </strong>
              <button
                className="link"
                onClick={() => {
                  const next = { ...results };
                  delete next[f.key];
                  review(next);
                  edit({
                    files: files.filter((v) => v !== f),
                    excluded: excluded.filter(
                      (k) => !k.startsWith(f.key + ":"),
                    ),
                  });
                }}
              >
                Remove
              </button>
            </div>
            {result?.issue && <p>{result.issue}</p>}
            {!result?.passages.length && (
              <label>
                Reconnect {i + 1} · {f.name}{" "}
                <input
                  type="file"
                  accept=".pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void add([file], f);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
            {result?.passages.map((p, j) => {
              const key = f.key + ":" + j;
              const short = tooShort(p.text);
              return (
                <div key={key}>
                  <label>
                    <input
                      type="checkbox"
                      disabled={!p.text || short}
                      checked={!!p.text && !short && !excluded.includes(key)}
                      onChange={(e) =>
                        edit({
                          excluded: e.target.checked
                            ? excluded.filter((k) => k !== key)
                            : [...excluded, key],
                        })
                      }
                    />{" "}
                    {documents[i].source.title} · {p.location}
                  </label>
                  <p className="max-h-40 overflow-auto whitespace-pre-wrap">
                    {p.text}
                  </p>
                  {p.warning || (short && "Too short for Gemini")}
                </div>
              );
            })}
          </section>
        );
      })}
      <label>
        Paste notes
        <textarea
          className="block w-full border rounded-lg p-3"
          value={notes}
          onChange={(e) => edit({ notes: e.target.value })}
        />
      </label>
      {!!notes.trim() && tooShort(notes) && (
        <p>Notes omitted. Enter at least eight characters.</p>
      )}
      <GuideSettings
        value={settings}
        change={(settings) => edit({ settings })}
      />
      <label>
        Generation mode{" "}
        <select
          value={ai ? "ai" : "offline"}
          onChange={(e) => {
            reset();
            mode(e.target.value === "ai");
          }}
        >
          <option value="offline">Offline outline</option>
          <option value="ai">Gemini · public or synthetic only</option>
        </select>
      </label>
      <p>
        {parts.length} included pages or notes · {chars} characters ·
        approximately {Math.ceil(chars / 4)} text tokens
      </p>
      {oversized && (
        <p role="alert">Select at most 30 pages and 60,000 characters.</p>
      )}
      {gaps && (
        <label>
          <input
            type="checkbox"
            checked={omissionsAccepted}
            onChange={(e) => {
              acceptOmissions(e.target.checked);
              approveSending(false);
            }}
          />{" "}
          Accept omissions and use readable selections only
        </label>
      )}
      {ai ? (
        <div className="grid gap-3 rounded-xl border p-4">
          <p>
            Google Gemini via Cortex · Free-tier tests only. Paid keys may incur
            charges. Google may retain and review free-tier inputs and outputs
            for product improvement. Cortex processes the request without saving
            it on the server. The guide stays on this device.
          </p>
          <p>
            Cortex verifies your session. Only the numbered text, locations and
            settings below go to Google. Check for identifying text. Quote
            matching does not verify claims.
          </p>
          <details>
            <summary>Exact request to Cortex</summary>
            <pre className="whitespace-pre-wrap max-h-64 overflow-auto">
              {payload}
            </pre>
          </details>
          <label>
            <input
              type="checkbox"
              checked={sendingApproved}
              onChange={(e) => approveSending(e.target.checked)}
            />{" "}
            I confirm all text and instructions are public or synthetic and
            consent to sending them to Gemini.
          </label>
        </div>
      ) : (
        <p>
          Free and local. Keep private coursework here. The outline extracts
          sentences in source order using depth, instruction keywords and
          practice questions. Other formatting and coverage options apply to
          Gemini.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <Button disabled={blocked} onClick={save}>
        {busy
          ? "Working…"
          : ai
            ? "Generate with Gemini"
            : "Save offline outline"}
      </Button>
      <Button variant="ghost" onClick={() => close()}>
        Back to library
      </Button>
    </fieldset>
  );
}
