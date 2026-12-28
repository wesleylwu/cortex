import { hasOpenOverlay } from "./navigation";
import { Maximize2, Minimize2, Quote, X } from "lucide-react";
import { Button } from "./button";
import { useLayoutEffect, useRef, useState } from "react";
import {
  openLibrary,
  type SavedGuide,
  type Assessment,
  type Position,
  type Version,
} from "./library-store";

function Evidence({
  citation: c,
  number,
}: {
  citation: Version["citations"][number];
  number: number;
}) {
  return (
    <blockquote className="grid gap-2 border-l-2 border-[var(--accent)] pl-4">
      <strong>
        [{number}] {c.claim || "Saved evidence"}
      </strong>
      <p>
        {c.name} · {c.sourceId} · {c.revision}
        {c.slide ? " · Slide " + c.slide : c.page && " · Page " + c.page}
      </p>
      <div className="whitespace-pre-wrap rounded-xl bg-[var(--tint)] p-4 text-[17px] leading-7">
        {c.excerpt}
      </div>
      <small>Revision fingerprint · {c.fingerprint}</small>
      <small>
        Claim unverified. Check whether this excerpt supports the claim.
      </small>
      {c.url?.startsWith("https://") ? (
        <a className="underline" rel="noreferrer" target="_blank" href={c.url}>
          Open source
        </a>
      ) : (
        <small>Reconnect source to view the original file</small>
      )}
    </blockquote>
  );
}
export function Reader({
  owner,
  guide,
  close,
}: {
  owner: string;
  guide: SavedGuide;
  close: () => void;
}) {
  const [focused, setFocused] = useState(false);
  useLayoutEffect(() => {
    if (!focused) return;
    function escape(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        !event.repeat &&
        !event.defaultPrevented &&
        !hasOpenOverlay()
      )
        setFocused(false);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [focused]);
  const savedIndex = guide.readingVersion ?? guide.versions.length - 1;
  const [index, setIndex] = useState(savedIndex);
  return (
    <div className="reader grid min-w-0 gap-4" data-focus={focused}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="reader-nav flex flex-wrap items-center gap-3">
          <button className="link" onClick={close}>
            Back to library
          </button>
          <select
            className="max-w-full"
            aria-label="Guide version"
            value={index}
            onChange={(e) => setIndex(Number(e.target.value))}
          >
            {guide.versions.map((_, i) => (
              <option key={i} value={i}>
                {guide.versions[i].conflictTitle
                  ? "Conflict · " + guide.versions[i].conflictTitle
                  : i
                    ? "Version " + (i + 1)
                    : "Original guide"}
              </option>
            ))}
          </select>
        </div>
        <Button variant="secondary" onClick={() => setFocused(!focused)}>
          {focused ? <Minimize2 /> : <Maximize2 />}
          {focused ? "Exit focus mode" : "Focus mode"}
        </Button>
      </div>
      <h1 className="leading-tight">{guide.title}</h1>
      <ReadingPane
        owner={owner}
        id={guide.id}
        switching={index !== savedIndex}
        progress={
          guide.versions[index].position?.percent ??
          (index === savedIndex ? guide.progress : 0)
        }
        index={index}
        key={index}
        version={guide.versions[index]}
      />
    </div>
  );
}

function ReadingPane({
  owner,
  id,
  index,
  progress,
  switching,
  version,
}: {
  owner: string;
  id: string;
  index: number;
  progress: number;
  switching: boolean;
  version: Version;
}) {
  const [failed, fail] = useState(false);
  const initial = useRef(version.position);
  const store = useRef<ReturnType<typeof openLibrary> | null>(null);
  function save(
    change:
      { position: Position } | { section: number; assessment: Assessment },
  ) {
    store.current?.guides
      .update(id, (guide) => {
        const current = guide.versions[index];
        if ("position" in change) {
          current.position = change.position;
          guide.progress = change.position.percent;
          guide.readingVersion = index;
        } else {
          current.study ??= {};
          current.study[change.section] = change.assessment;
        }
      })
      .catch(() => fail(true));
  }

  const { citations, content } = version;
  const blocks = version.sections ?? [content];
  const references = blocks.map((): number[] => []);
  citations.forEach((citation, number) =>
    references[citation.section ?? 0]?.push(number),
  );
  const [selected, select] = useState<number | "all">();
  const contents = useRef<HTMLDetailsElement>(null);
  useLayoutEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const list = contents.current!;
    function updateContents() {
      list.open = desktop.matches;
    }
    updateContents();
    desktop.addEventListener("change", updateContents);
    return () => desktop.removeEventListener("change", updateContents);
  }, []);
  useLayoutEffect(() => {
    if (selected !== undefined) {
      dialog.current!.showModal();
      dialog.current!.scrollTop = 0;
    }
  }, [selected]);
  const dialog = useRef<HTMLDialogElement>(null);
  const pane = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const library = openLibrary(owner);
    store.current = library;
    const element = pane.current!;
    const position = initial.current;
    if (switching)
      library.guides
        .update(id, { readingVersion: index, progress: position?.percent ?? 0 })
        .catch(() => fail(true));
    if (position) {
      const target = element.children[position.section] as HTMLElement;
      if (target)
        element.scrollTop =
          position.percent === 100
            ? element.scrollHeight
            : target.offsetTop + target.offsetHeight * position.fraction;
    }
    let last = element.scrollTop;
    function record() {
      const top = element.scrollTop;
      if (top === last) return;
      last = top;
      const sections = Array.from(element.children) as HTMLElement[];
      const section = sections.findLastIndex((s) => s.offsetTop <= top + 0.5);
      const target = sections[section];
      if (!target) return;
      const distance = element.scrollHeight - element.clientHeight;
      save({
        position: {
          section,
          fraction: (top - target.offsetTop) / target.offsetHeight,
          percent:
            distance <= 0
              ? 0
              : distance - top <= 1
                ? 100
                : Math.floor((100 * top) / distance),
        },
      });
    }
    element.addEventListener("scrollend", record);
    window.addEventListener("pagehide", record);
    return () => {
      record();
      element.removeEventListener("scrollend", record);
      window.removeEventListener("pagehide", record);
      library.db.close();
    };
  }, [owner, id, index]);
  const understood = Object.values(version.study ?? {}).filter(
    (v) => v === "understood",
  ).length;
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[var(--muted)]">
        <div className="flex min-w-32 flex-1 items-center gap-3">
          <progress
            aria-label="Reading progress"
            max={100}
            value={progress}
            className="[--bar:var(--accent)]"
          />
          {progress}% read
        </div>
        <span>
          {understood} of {blocks.length} understood
        </span>
        {!!citations.length && (
          <button className="link min-h-11" onClick={() => select("all")}>
            <Quote />
            Citations
          </button>
        )}
      </div>
      {failed && <p role="alert">Could not save reading or study progress.</p>}
      <div className="relative">
        <details
          ref={contents}
          className="contents-list max-h-[25dvh] overflow-auto rounded-xl bg-[var(--tint)] p-3 lg:max-h-[65dvh]"
        >
          <summary className="cursor-pointer font-semibold">Contents</summary>
          {blocks.map((block, i) => (
            <button
              key={i}
              className="min-h-11 w-full py-2 text-left text-sm text-[var(--muted)]"
              onClick={() => {
                const section = pane.current!.children[i] as HTMLElement;
                if (!window.matchMedia("(min-width: 1024px)").matches)
                  contents.current!.open = false;
                section.focus({ preventScroll: true });
                pane.current!.scrollTop = section.offsetTop;
              }}
            >
              {i + 1}. {block.split("\n")[0].slice(0, 80)}
            </button>
          ))}
        </details>
        <div
          ref={pane}
          role="region"
          aria-label="Guide text"
          tabIndex={0}
          className="guide-text relative mx-auto min-w-0 overflow-y-auto rounded-2xl border border-[var(--line)] text-[17px] leading-8"
        >
          {blocks.map((block, i) => {
            const [heading, ...lines] = block.split("\n");
            return (
              <section
                key={i}
                tabIndex={-1}
                className="grid gap-4 border-b border-[var(--line)] p-5 last:border-0 sm:p-8 -outline-offset-4"
              >
                <h3 className="!text-[22px]">{heading}</h3>
                {lines
                  .join("\n")
                  .split(/\n{2,}/)
                  .filter(Boolean)
                  .map((paragraph, j) => (
                    <div className="whitespace-pre-wrap" key={j}>
                      {paragraph}
                    </div>
                  ))}
                <div className="flex flex-wrap gap-2">
                  {references[i].map((j) => (
                    <button
                      key={j}
                      aria-label={"Citation " + (j + 1)}
                      className="link min-h-11 rounded-full px-4 text-sm font-semibold bg-[var(--active)]"
                      onClick={() => select(j)}
                    >
                      <Quote /> [{j + 1}]
                    </button>
                  ))}
                </div>
                <small>
                  {references[i].length
                    ? "Claim unverified · Compare with cited evidence."
                    : "Missing evidence for this section."}
                </small>
                <label className="flex flex-wrap items-center gap-3 text-sm font-semibold">
                  Study progress{" "}
                  <select
                    aria-label={"Study progress for " + heading}
                    value={version.study?.[i] ?? "unmarked"}
                    onChange={(e) =>
                      save({
                        section: i,
                        assessment: e.target.value as Assessment,
                      })
                    }
                  >
                    <option value="unmarked">Unmarked</option>
                    <option value="review">Needs review</option>
                    <option value="understood">Understood</option>
                  </select>
                </label>
              </section>
            );
          })}
        </div>
        {selected !== undefined && (
          <dialog
            onClose={() => select(undefined)}
            aria-label="Evidence"
            ref={dialog}
            className="evidence bg-[var(--paper)] text-[var(--ink)] backdrop:bg-black/40"
          >
            <div className="sticky top-0 flex items-center justify-between bg-[var(--paper)] px-5 py-3 border-b border-[var(--line)]">
              <h2 className="!m-0">Evidence</h2>
              <button
                aria-label="Close evidence"
                className="min-h-11 min-w-11 justify-center rounded-full bg-[var(--tint)]"
                onClick={() => dialog.current!.close()}
              >
                <X />
              </button>
            </div>
            <div className="grid gap-8 p-5">
              {selected === "all" ? (
                citations.map((c, i) => (
                  <Evidence key={i} citation={c} number={i + 1} />
                ))
              ) : (
                <Evidence
                  citation={citations[selected]}
                  number={selected + 1}
                />
              )}
            </div>
          </dialog>
        )}
      </div>
    </>
  );
}
