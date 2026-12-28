import type { Preset } from "./snapshot";
import {
  readFile,
  fingerprint,
  type ResourceReview,
  type DocumentRef,
} from "./materials";
import type { Transfer } from "../../extension/canvas/transfer";
import { GuideSettings } from "./guide-settings";
import type { Result } from "../../extension/extraction/types";
import { useEffect, useRef, useState } from "react";
import { defaults, type Settings } from "../../extension/canvas/panel";
import {
  CitationError,
  hasOmissions,
  exceedsLimit,
  inputs,
  outline,
  verifiedSections,
} from "../../extension/components/composition";
import {
  defaultColor,
  openLibrary,
  saveGuide,
  type Course,
} from "./library-store";
import { FileText, Upload, Check } from "lucide-react";
import { Courses, courseLabel } from "./courses";
import { useActionDialog } from "./action-dialog";
import { Button } from "./button";

type Draft = {
  step?: number;
  ai?: boolean;
  files: DocumentRef[];
  excluded: string[];
  notes: string;
  settings: Settings;
  title: string;
};
function draftKey(owner: string, courseId?: string) {
  return JSON.stringify(["creation", owner, courseId]);
}
export function privateDraftKeys(owner: string) {
  const prefix = JSON.stringify(["creation", owner]).slice(0, -1) + ",";
  return Object.keys(localStorage).filter(
    (key) => key.startsWith(prefix) || key === "generation:" + owner,
  );
}
function load(key: string, preferred?: Preset["value"]): Draft {
  const raw = localStorage.getItem(key);
  return raw
    ? JSON.parse(raw)
    : {
        files: [],
        excluded: [],
        notes: "",
        settings: { ...defaults(), ...preferred },
        title: "Study guide",
      };
}

export type CanvasDraft = {
  id: string;
  course: Course;
  draft: Draft;
  results: Record<string, ResourceReview>;
};

export async function prepareCanvas(data: Transfer): Promise<CanvasDraft> {
  const results: Record<string, ResourceReview> = {};
  const files = await Promise.all(
    data.materials.map(async ({ name, url, issue, passages }) => {
      const key = crypto.randomUUID();
      results[key] = { issue, passages };
      return {
        key,
        name,
        url,
        fingerprint: await fingerprint(
          new TextEncoder().encode(JSON.stringify(passages)),
        ),
      };
    }),
  );
  return {
    id: crypto.randomUUID(),
    course: {
      id: "",
      name: "UCR · " + data.courseId,
      term: "Canvas",
      color: defaultColor,
      canvas: { origin: "https://elearn.ucr.edu", courseId: data.courseId },
    },
    draft: {
      files,
      settings: data.settings,
      excluded: [],
      notes: "",
      title: "UCR · " + data.courseId + " study guide",
    },
    results,
  };
}

function documentsFor(
  files: DocumentRef[],
  results: Record<string, ResourceReview>,
): Result[] {
  return files.map((f, i) => ({
    ...results[f.key],
    source: {
      key: f.key,
      title: i + 1 + " · " + f.name,
      kind: "file",
      href: "",
    },
    passages: results[f.key]?.passages ?? [],
  }));
}
export async function quickOutline(
  owner: string,
  { id, course, draft, results }: CanvasDraft,
) {
  const parts = inputs(documentsFor(draft.files, results));
  if (!parts.length) throw Error();
  await storeGuide(
    owner,
    { id, course, draft, parts, created: Date.now(), storageKey: "" },
    outline(parts, draft.settings),
    false,
  );
}

type Props = {
  preferred?: Preset["value"];
  presets: Preset[];
  canvas?: CanvasDraft;
  owner: string;
  generation?: ReturnType<typeof useGeneration>;
  courses: Course[];
  initial: string;
  close: (id?: string) => void;
};
export function Creator(props: Props) {
  const { courses, initial } = props;
  const independent = courses.find(
    (c) => !c.canvas && c.name === "Independent study" && c.term === "Personal",
  );
  const [revision, remount] = useState(0);
  const [selected, select] = useState(
    courses.find((c) => c.id === initial)?.id ?? independent?.id ?? "",
  );
  const course =
    props.canvas?.course ??
    (selected ? courses.find((c) => c.id === selected) : independent);
  return (
    <Editor
      key={revision}
      {...props}
      initialCourse={course}
      select={(id) => {
        select(id);
        remount((n) => n + 1);
      }}
    />
  );
}

function Editor({
  preferred,
  presets,
  canvas,
  owner,
  generation,
  close,
  courses,
  initialCourse,
  select,
}: Props & { initialCourse?: Course; select: (id: string) => void }) {
  const preview = !generation;
  const waiting = generation?.waiting;
  useEffect(
    () => () => {
      if (waiting) waiting.current = "";
    },
    [waiting],
  );
  const [created, setCreated] = useState<Course>();
  const course = created ?? initialCourse;
  const storageKey = draftKey(owner, course?.id);
  const { requestText } = useActionDialog();
  const [draft, set] = useState<Draft>(() =>
    preview
      ? {
          title: "Forest ecology",
          notes:
            "The canopy shelters birds and limits light reaching the forest floor.",
          settings: { ...defaults(), ...preferred },
          files: [],
          excluded: [],
        }
      : (canvas?.draft ?? load(storageKey, preferred)),
  );
  const [saved, setSaved] = useState(
    () => !preview && !canvas && !!localStorage.getItem(storageKey),
  );
  const [resuming, resume] = useState(saved);
  const [step, show] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const reconnect = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  function go(index: number) {
    edit({ step: index });
    resume(false);
    show(index);
    requestAnimationFrame(() => {
      heading.current?.focus();
      heading.current?.parentElement?.scrollIntoView({ block: "start" });
    });
  }
  const [error, fail] = useState("");
  const [reading, setReading] = useState("");
  const [busy, run] = useState(false);
  const [results, review] = useState<Record<string, ResourceReview>>(
    canvas?.results ?? {},
  );
  const ai = draft.ai ?? false;
  const [offline, setOffline] = useState(!navigator.onLine);
  useEffect(() => {
    function update() {
      setOffline(!navigator.onLine);
      approveSending(false);
    }
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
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
    if (busy || preview || !list.length) return;
    run(true);
    reset();
    const selected = list.map(
      (file) => existing ?? { key: crypto.randomUUID(), name: file.name },
    );
    // Persist reconnect targets before opening the first file.
    if (!existing) edit({ files: [...files, ...selected] });
    const updated = [...files];
    const parsed = { ...results };
    try {
      for (const [index, file] of list.entries()) {
        setReading(file.name + " · " + (index + 1) + " of " + list.length);
        const { ref, result } = await readFile(
          file,
          selected[index],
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
      setReading("");
      review(parsed);
      edit({ files: updated });
    } finally {
      run(false);
    }
  }
  function edit(change: Partial<Draft>, key = storageKey) {
    reset();
    const next = { ...draft, ...change };
    set(next);
    fail("");
    try {
      if (canvas || preview) return;
      localStorage.setItem(key, JSON.stringify(next));
      setSaved(true);
      resume(false);
    } catch {
      setSaved(false);
      fail("Draft could not be saved on this device.");
    }
  }
  const documents = documentsFor(files, results);
  const all = inputs([
    ...documents,
    {
      source: { key: "notes", title: "Pasted notes", kind: "page", href: "" },
      passages: [{ location: "Notes", text: notes.trim() }],
    },
  ]);
  const tooShort = (text: string) => step !== 0 && ai && text.trim().length < 8;
  const parts = all.filter(
    (p) => !excluded.includes(p.key) && !tooShort(p.text),
  );
  const gaps = parts.length !== all.length || hasOmissions(documents);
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
  const oversized = exceedsLimit(chars, parts.length);
  const blocked =
    !chars ||
    oversized ||
    !title.trim() ||
    (gaps && !omissionsAccepted) ||
    (ai &&
      (offline ||
        !sendingApproved ||
        !!generation?.pending ||
        generation?.blocked));
  async function save() {
    if (!generation || blocked || busy) return;
    approveSending(false);
    fail("");
    run(true);
    try {
      const job = {
        id: crypto.randomUUID(),
        draft,
        course,
        parts,
        storageKey,
        created: Date.now(),
      };
      if (ai) {
        generation.waiting.current = job.id;
        await generation.submit(job, payload);
        return;
      }
      await storeGuide(owner, job, outline(parts, settings), false);
      const id = job.id;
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
  if (generation?.pending && generation.waiting.current === generation.pending)
    return (
      <div className="review">
        <h2>{title}</h2>
        <p>You can keep studying while Cortex prepares your guide.</p>
        <Button onClick={() => close()}>Continue in workspace</Button>
      </div>
    );
  const steps = ["Add materials", "Customize", "Review & create"];
  return (
    <fieldset disabled={busy} className="creator grid min-w-0">
      <div>
        <ol className="steps">
          {steps.map((name, i) => (
            <li key={name} aria-current={step === i ? "step" : undefined}>
              <span>{step > i ? <Check size={16} /> : i + 1}</span>
              {name}
            </li>
          ))}
        </ol>
        <h2 tabIndex={-1} ref={heading}>
          {steps[step]}
        </h2>
        {preview ? (
          <p>Fictional preview · Sign in to upload PDFs or create a guide.</p>
        ) : canvas ? (
          <p>
            Canvas materials stay in this tab until you save or approve
            generation.
          </p>
        ) : (
          <p role="status">
            {saved ? "Saved locally." : "Drafts stay on this device."}{" "}
            {files.length > 0 && "Reconnect PDFs after leaving this page."}{" "}
            {resuming && (
              <button
                className="link"
                onClick={() => {
                  resume(false);
                  if (files.length) reconnect.current?.focus();
                  else if (chars && !oversized && title.trim())
                    go(draft.step || 1);
                  else heading.current?.focus();
                }}
              >
                Resume draft
              </button>
            )}
          </p>
        )}
      </div>
      {step === 0 && (
        <>
          {canvas ? (
            <p>{courseLabel(canvas.course)}</p>
          ) : (
            <div className="flex flex-wrap gap-3 items-end">
              <label className="min-w-0 grow">
                Course
                <select
                  disabled={preview}
                  value={course?.id ?? ""}
                  onChange={(e) => {
                    setCreated(undefined);
                    select(e.target.value);
                  }}
                >
                  {!courses.some(
                    (c) =>
                      c.name === "Independent study" &&
                      c.term === "Personal" &&
                      !c.canvas,
                  ) && <option value="">Independent study</option>}
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {courseLabel(c)}
                    </option>
                  ))}
                </select>
              </label>
              {!preview && (
                <Courses
                  inline
                  courses={courses}
                  owner={owner}
                  choose={(c) => {
                    setCreated(c);
                    edit({}, draftKey(owner, c.id));
                  }}
                />
              )}
            </div>
          )}
          <label>
            Guide title{" "}
            <input
              readOnly={preview}
              value={title}
              onChange={(e) => edit({ title: e.target.value })}
            />
          </label>
          <div
            className="drop-zone"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void add(Array.from(e.dataTransfer.files));
            }}
          >
            <Upload aria-hidden />
            <strong>Drop PDFs here</strong>
            <small>Up to 50 MB per file</small>
            <Button disabled={preview} onClick={() => picker.current?.click()}>
              Choose PDFs
            </Button>
            <input
              hidden
              disabled={preview}
              aria-label="Choose PDFs"
              ref={picker}
              type="file"
              multiple
              accept=".pdf,application/pdf"
              onChange={(e) => {
                void add(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
          </div>
          {files.map((f, i) => {
            const result = results[f.key];
            return (
              <section key={f.key} className="grid gap-2 border rounded-xl p-4">
                <div className="flex justify-between">
                  <strong>
                    <FileText className="inline mr-2" size={18} />
                    {i + 1} · {f.name}
                  </strong>
                  {!canvas?.results[f.key] && (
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
                  )}
                </div>
                <p role="status">
                  {!result
                    ? busy
                      ? "Reading PDF…"
                      : "Reconnect required"
                    : result.issue
                      ? "Needs attention"
                      : result.passages.length +
                        " pages · " +
                        (hasOmissions([documents[i]])
                          ? "Check warnings"
                          : "Ready")}
                </p>
                {result?.issue && <p>{result.issue}</p>}
                {!canvas?.results[f.key] && !result?.passages.length && (
                  <label>
                    Reconnect {i + 1} · {f.name}{" "}
                    <input
                      ref={i === 0 ? reconnect : undefined}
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
                          checked={
                            !!p.text && !short && !excluded.includes(key)
                          }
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
              readOnly={preview}
              value={notes}
              onChange={(e) => edit({ notes: e.target.value })}
            />
          </label>
        </>
      )}
      {step === 1 && (
        <>
          <GuideSettings
            reset={{ ...defaults(), ...preferred }}
            preview={preview}
            value={settings}
            change={(settings) => edit({ settings })}
          />
          {!preview && (
            <>
              {" "}
              <label>
                Saved presets
                <select
                  value=""
                  onChange={(e) => {
                    const preset = presets.find((p) => p.id === e.target.value);
                    if (preset)
                      edit({
                        settings: {
                          ...preset.value,
                          instructions: settings.instructions,
                        },
                      });
                  }}
                >
                  <option value="">Apply saved settings</option>
                  {presets.map((p) => (
                    <option key={p.id}>{p.id}</option>
                  ))}
                </select>
              </label>
              <Button
                variant="secondary"
                onClick={async () => {
                  const id = await requestText({
                    title: "Save template",
                    field: "Template name",
                    submit: "Save",
                  });
                  if (!id) return;
                  const library = openLibrary(owner);
                  const { template, depth, order, include, supplemental } =
                    settings;
                  try {
                    await library.settings.put({
                      id,
                      value: { template, depth, order, include, supplemental },
                    });
                  } catch {
                    fail("Could not save template.");
                  } finally {
                    library.db.close();
                  }
                }}
              >
                Save template
              </Button>
            </>
          )}
          <label>
            Generation mode{" "}
            <select
              value={ai ? "ai" : "offline"}
              onChange={(e) => {
                edit({ ai: e.target.value === "ai" });
              }}
            >
              <option value="offline">Offline outline</option>
              <option disabled={offline} value="ai">
                Gemini · public or synthetic only
              </option>
            </select>
          </label>
        </>
      )}
      {step === 2 && (
        <>
          <section className="review">
            <h3>{title}</h3>
            <p>{course ? courseLabel(course) : "Independent study"}</p>
            <p>
              {settings.template} · {settings.depth} · {settings.order} ·{" "}
              {ai ? "Gemini" : "Offline outline"}
            </p>
            <p>
              {settings.include.join(", ")}
              {settings.supplemental && " · Supplemental context"}
            </p>
            {settings.instructions && <p>{settings.instructions}</p>}
            {files.map((file, i) => (
              <div key={file.key}>
                <strong>{file.name}</strong>
                <p>
                  {documents[i].issue ||
                    (!documents[i].passages.length
                      ? "Omitted · no readable pages"
                      : documents[i].passages
                          .map(
                            (p, j) =>
                              p.location +
                              (!parts.some(
                                (part) => part.key === file.key + ":" + j,
                              )
                                ? " (omitted)"
                                : p.warning
                                  ? " · " + p.warning
                                  : ""),
                          )
                          .join(", "))}
                </p>
              </div>
            ))}
            {notes.trim() && (
              <p>
                Pasted notes ·{" "}
                {tooShort(notes) ? "Omitted · too short" : "Included"}
              </p>
            )}
          </section>
        </>
      )}
      <p>
        {parts.length} included pages or notes · {chars} characters ·
        approximately {Math.ceil(chars / 4)} text tokens
      </p>
      {oversized && (
        <p role="alert">Select at most 30 pages and 60,000 characters.</p>
      )}
      <div role="status">
        {offline && (
          <p>
            Gemini requires a connection. Choose Offline outline to continue.
          </p>
        )}
        {notes.trim() && tooShort(notes) && (
          <p>
            Notes omitted. Enter at least eight characters or choose Offline
            outline.
          </p>
        )}
      </div>
      {!chars && <p>Add readable text or reconnect a PDF to create a guide.</p>}
      {!title.trim() && <p>Enter a guide title to continue.</p>}
      {step === 2 && !preview && (
        <>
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
                Google Gemini via Cortex · Free-tier tests only. Paid keys may
                incur charges. Google may retain and review free-tier inputs and
                outputs for product improvement. Cortex keeps submitted material
                until completion, cancellation or one hour, and the result for
                up to 24 hours. Reopen this library on this device within 24
                hours to save it.
              </p>
              <p role="status">One job · {generation?.allowance}</p>
              <p>
                Cortex verifies your session. Only the numbered text, locations
                and settings below go to Google. Check for identifying text.
                Quote matching does not verify claims.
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
              This outline stays on this device until you delete it or sign out.
              The outline extracts sentences in source order using depth,
              instruction keywords and practice questions. Other formatting and
              coverage options apply to Gemini.
            </p>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {busy && (
        <p role="status">
          {reading ? "Reading " + reading : "Creating guide…"}
        </p>
      )}
      <footer>
        <Button
          variant="secondary"
          onClick={() => (step ? go(step - 1) : close())}
        >
          {step ? "Back" : preview ? "Close preview" : "Back to library"}
        </Button>
        {step < 2 ? (
          <Button
            disabled={step === 0 && (!chars || oversized || !title.trim())}
            onClick={() => go(step + 1)}
          >
            Continue
          </Button>
        ) : preview ? (
          <a className="link" href="/account">
            Sign in to create
          </a>
        ) : (
          <Button aria-busy={busy} disabled={blocked} onClick={save}>
            {busy
              ? "Working…"
              : ai
                ? "Generate with Gemini"
                : "Save offline outline"}
          </Button>
        )}
      </footer>{" "}
    </fieldset>
  );
}

type Job = {
  id: string;
  draft: Draft;
  course?: Course;
  parts: ReturnType<typeof inputs>;
  storageKey: string;
  created: number;
};

async function storeGuide(
  owner: string,
  job: Job,
  sections: ReturnType<typeof outline>,
  ai: boolean,
) {
  const { id, draft, course, storageKey } = job;
  const { notes, title, files } = draft;
  const notesHash = await fingerprint(new TextEncoder().encode(notes.trim()));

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
    localOnly: !ai,
    id,
    title: title.trim(),
    courseId: course?.id || undefined,
    canvas: course?.canvas,
    course: course?.name ?? "Independent study",
    term: course?.term ?? "Personal",
    created: job.created,
    progress: 0,
    versions: [
      {
        sections: blocks,
        content: blocks.join("\n\n"),
        citations: sections.flatMap((s, section) =>
          s.citations.map((c) => {
            const file = files.find((f) => f.key === c.source.id);
            const hash = file?.fingerprint ?? notesHash;
            const slide = c.location.startsWith("Slide ");
            return {
              section,
              claim: ai ? s.text : s.title,
              sourceId: c.source.id === "notes" ? id : c.source.id,
              name: c.source.title,
              revision: hash.slice(0, 12),
              fingerprint: hash,
              url: file?.url,
              slide: slide ? c.page : undefined,
              page: c.location.startsWith("Page ") ? c.page : undefined,
              excerpt: c.excerpt,
            };
          }),
        ),
      },
    ],
  });
  if (!course) {
    // The student may have edited the draft while generation ran.
    const latest = localStorage.getItem(storageKey);
    const key = draftKey(owner, assigned);
    try {
      if (!latest || localStorage.getItem(key) !== null) return;
      localStorage.setItem(key, latest);
      localStorage.removeItem(storageKey);
    } catch {
      // Keep the original draft if storage is full.
    }
  }
}

type Usage = {
  monthly_used: number;
  monthly_limit: number;
  monthly_reset: number;
  used: number;
  limit: number;
  blocked: boolean;
  reset: number;
};
export function useGeneration(
  owner: string,
  token: string,
  open: (id: string) => void,
) {
  const waiting = useRef("");
  const [ready, setReady] = useState("");
  const key = "generation:" + owner;
  const [pending, setPending] = useState<Job | null>(() =>
    JSON.parse(localStorage.getItem(key) ?? "null"),
  );
  const [usage, setUsage] = useState<Usage | null>();
  const [notice, setNotice] = useState({ message: "", success: false });
  function notify(message: string, success = false) {
    setNotice({ message, success });
  }
  const [error, fail] = useState("");
  const [cancel, setCancel] = useState(false);
  const headers = { Authorization: "Bearer " + token };
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch("/api/generate?usage", {
          headers,
          signal: controller.signal,
        });
        setUsage(response.ok ? await response.json() : null);
      } catch {
        if (!controller.signal.aborted) setUsage(null);
      }
    }
    refresh();
    window.addEventListener("online", refresh, { signal: controller.signal });
    const timer = setInterval(refresh, 60000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [token, pending]);

  function clear(job: Job) {
    if (JSON.parse(localStorage.getItem(key) ?? "null")?.id === job.id)
      localStorage.removeItem(key);
    setPending(null);
    setCancel(false);
  }

  async function submit(job: Job, payload: string) {
    fail("");
    const claimed = await navigator.locks.request(key, () => {
      const previous = JSON.parse(localStorage.getItem(key) ?? "null");
      if (previous && Date.now() - previous.created < 86400000) return false;
      localStorage.setItem(key, JSON.stringify(job));
      return true;
    });
    if (!claimed) {
      fail(
        "A guide is already in progress. Return to its tab or reload the library to resume.",
      );
      return;
    }
    setReady("");
    notify("Preparing guide…");
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
          "x-job": job.id,
        },
        body: payload,
        redirect: "error",
        signal: AbortSignal.timeout(12000),
      });
      if (response.status >= 400 && response.status < 500) {
        clear(job);
        notify("");
        fail(
          response.status === 429
            ? "Generation limit reached. Try after reset."
            : "Generation failed. Review your selection and sign-in.",
        );
        return;
      }
    } catch {
      /* Check for acceptance before inviting a new submission. */
    }
    setPending(job);
  }

  useEffect(() => {
    if (!pending) return;
    const job = pending;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        if (Date.now() - job.created >= 86400000) {
          clear(job);
          notify("");
          fail("Generation expired. Review and submit again.");
          return;
        }
        const response = await fetch("/api/generate?status", {
          method: cancel ? "PATCH" : "GET",
          headers: { ...headers, "x-job": job.id },
          signal: AbortSignal.timeout(10000),
        });
        if (stopped) return;
        if (response.status === 404) {
          clear(job);
          notify("");
          fail("Generation failed or expired. Review and submit again.");
          return;
        }
        if (!response.ok) throw Error();
        const { state, result } = await response.json();
        if (stopped) return;
        fail("");
        if (state === "ready") {
          const sections = verifiedSections(
            result,
            job.parts,
            job.draft.settings,
          );
          await storeGuide(owner, job, sections, true);
          if (stopped) return;
          clear(job);
          notify("Guide ready · " + job.draft.title, true);
          if (
            waiting.current === job.id &&
            location.pathname === "/create" &&
            !document.querySelector('[role="dialog"]')
          )
            open(job.id);
          else setReady(job.id);
          return;
        }
        if (
          state === "cancelled" ||
          state === "failed" ||
          state === "expired"
        ) {
          clear(job);
          notify(state === "cancelled" ? "Generation cancelled." : "");
          if (state !== "cancelled")
            fail(
              "Generation failed or expired. Review and try again or save offline.",
            );
          return;
        }
        notify(
          state === "verifying"
            ? "Verifying citations…"
            : state === "generating"
              ? "Generating guide…"
              : "Preparing guide…",
        );
      } catch (e) {
        if (stopped) return;
        if (e instanceof CitationError) {
          clear(job);
          notify("");
          fail("Generation failed. " + e.message);
          return;
        }
        fail(
          "Cannot retrieve or save guide. Check connection and device storage. Retrying…",
        );
      }
      timer = setTimeout(poll, 750);
    }
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [pending, cancel, token]);
  const limitMessage = usage?.blocked
    ? "Service limit reached"
    : usage && usage.monthly_used >= usage.monthly_limit
      ? "Monthly limit reached"
      : usage && usage.used >= usage.limit
        ? "Daily limit reached"
        : "";
  return {
    waiting,
    ready,
    dismiss: () => {
      setReady("");
      notify("");
    },
    pending: pending?.id,
    submit,
    notice,
    error,
    cancel: () => setCancel(true),
    blocked: !!limitMessage,
    allowance: usage
      ? (limitMessage ? limitMessage + " · " : "") +
        Math.max(0, usage.limit - usage.used) +
        " daily jobs remaining · resets " +
        new Date(usage.reset * 1000).toLocaleString() +
        " · " +
        Math.max(0, usage.monthly_limit - usage.monthly_used) +
        " monthly jobs remaining · resets " +
        new Date(usage.monthly_reset * 1000).toLocaleString()
      : usage === null
        ? "Usage unavailable. Offline outlines are still available."
        : "Checking daily limits…",
  };
}
