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
        [{number}] {c.claim}
      </strong>
      <p>
        {c.name} · {c.sourceId} · {c.revision}
        {c.slide ? " · Slide " + c.slide : c.page && " · Page " + c.page}
      </p>
      <div>{c.excerpt}</div>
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
  const [index, setIndex] = useState(
    guide.readingVersion ?? guide.versions.length - 1,
  );
  return (
    <>
      <div className="flex flex-wrap justify-between gap-3">
        <button className="link" onClick={close}>
          Back to library
        </button>
        <select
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
      <h2 className="!m-0">{guide.title}</h2>
      <ReadingPane
        owner={owner}
        id={guide.id}
        switching={
          index !== (guide.readingVersion ?? guide.versions.length - 1)
        }
        index={index}
        key={index}
        version={guide.versions[index]}
      />
    </>
  );
}

function ReadingPane({
  owner,
  id,
  index,
  switching,
  version,
}: {
  owner: string;
  id: string;
  index: number;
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
  const [selected, select] = useState<number>();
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
          target.offsetTop + target.offsetHeight * position.fraction;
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
          percent: distance ? Math.round((100 * top) / distance) : 0,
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
      <p>
        {understood} of {blocks.length} understood
      </p>
      {failed && <p role="alert">Could not save reading or study progress.</p>}
      <div className="flex flex-col gap-4 lg:flex-row">
        <details
          open
          className="lg:max-w-[20%] max-h-[25dvh] lg:max-h-[65dvh] overflow-auto"
        >
          <summary className="cursor-pointer font-semibold">Contents</summary>
          {blocks.map((block, i) => (
            <button
              key={i}
              className="py-2 text-left"
              onClick={() => {
                const section = pane.current!.children[i] as HTMLElement;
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
          className="relative lg:flex-1 min-w-0 overflow-y-auto max-h-[65dvh] rounded-xl bg-[var(--tint)] text-[17px] leading-7"
        >
          {blocks.map((block, i) => {
            const [heading, ...lines] = block.split("\n");
            return (
              <section key={i} tabIndex={-1} className="p-5 grid gap-3">
                <h3>{heading}</h3>
                <div className="whitespace-pre-wrap">{lines.join("\n")}</div>
                <div className="flex flex-wrap gap-2">
                  {references[i].map((j) => (
                    <button
                      key={j}
                      aria-label={"Citation " + (j + 1)}
                      className="link rounded-lg px-3 bg-[var(--active)]"
                      onClick={() => {
                        select(j);
                        dialog.current!.showModal();
                      }}
                    >
                      [{j + 1}]
                    </button>
                  ))}
                </div>
                <small>
                  {references[i].length
                    ? "Claim unverified · Compare with cited evidence."
                    : "Missing evidence for this section."}
                </small>
                <label>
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
        {!!citations.length && (
          <>
            <details
              open
              className="lg:max-w-[28%] max-h-[65dvh] overflow-auto"
            >
              <summary className="cursor-pointer font-semibold">
                Citations
              </summary>
              <div className="grid gap-6 mt-4">
                {citations.map((c, i) => (
                  <Evidence key={i} citation={c} number={i + 1} />
                ))}
              </div>
            </details>
            <dialog
              onClose={() => select(undefined)}
              aria-label="Evidence"
              ref={dialog}
              className="m-auto w-md rounded-xl p-6 bg-[var(--paper)] text-[var(--ink)] backdrop:bg-black/40"
            >
              <button
                className="link mb-4"
                onClick={() => dialog.current!.close()}
              >
                Close evidence
              </button>
              {selected !== undefined && (
                <Evidence
                  citation={citations[selected]}
                  number={selected + 1}
                />
              )}
            </dialog>
          </>
        )}
      </div>
    </>
  );
}
