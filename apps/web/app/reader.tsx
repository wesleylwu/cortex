import { X } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import {
  openLibrary,
  type SavedGuide,
  type Position,
  type Version,
} from "./library-store";

function Evidence({
  citation,
  number,
  source,
}: {
  citation: Version["citations"][number];
  number: number;
  source: string | undefined;
}) {
  const location = citation.slide
    ? "Slide " + citation.slide
    : citation.page
      ? "Page " + citation.page
      : undefined;
  return (
    <figure className="grid gap-2">
      <figcaption className="flex flex-wrap items-baseline gap-x-2 text-sm">
        <strong>[{number}]</strong>
        {source && <span>{source}</span>}
        {location && <strong>{location}</strong>}
      </figcaption>
      <blockquote className="whitespace-pre-wrap rounded-r-xl border-l-2 border-[var(--accent)] bg-[var(--tint)] px-4 py-3 text-[17px] leading-7">
        {citation.excerpt}
      </blockquote>
    </figure>
  );
}
export function Reader({ owner, guide }: { owner: string; guide: SavedGuide }) {
  const latest = guide.versions.findLastIndex((version) => !version.conflictTitle);
  const index = latest < 0 ? guide.versions.length - 1 : latest;
  return (
    <div className="reader grid min-w-0 gap-4">
      <h1 className="leading-tight">{guide.title}</h1>
      <ReadingPane
        owner={owner}
        id={guide.id}
        index={index}
        key={index}
        version={guide.versions[index]}
      />
    </div>
  );
}

function SectionBody({ lines }: { lines: string[] }) {
  const blocks: {
    kind: "paragraph" | "bullets" | "numbered";
    lines: string[];
    start?: number;
  }[] = [];
  let current: (typeof blocks)[number] | undefined;
  for (const line of lines) {
    if (!line.trim()) {
      current = undefined;
      continue;
    }
    const bullet = /^\s*[-*•]\s+(.+)$/.exec(line);
    const numbered = /^\s*(\d{1,9})[.)]\s+(.+)$/.exec(line);
    const kind = bullet ? "bullets" : numbered ? "numbered" : "paragraph";
    if (current?.kind !== kind) {
      current = {
        kind,
        lines: [],
        start: numbered ? Number(numbered[1]) : undefined,
      };
      blocks.push(current);
    }
    current.lines.push(bullet?.[1] ?? numbered?.[2] ?? line);
  }
  return blocks.map(({ kind, lines, start }, index) => {
    if (kind === "paragraph")
      return (
        <p className="m-0 whitespace-pre-line" key={index}>
          {lines.join("\n")}
        </p>
      );
    const List = kind === "numbered" ? "ol" : "ul";
    return (
      <List
        className={`space-y-1 pl-6 ${kind === "numbered" ? "list-decimal" : "list-disc"}`}
        key={index}
        start={start}
      >
        {lines.map((line, item) => (
          <li key={item}>{line}</li>
        ))}
      </List>
    );
  });
}

function ReadingPane({
  owner,
  id,
  index,
  version,
}: {
  owner: string;
  id: string;
  index: number;
  version: Version;
}) {
  const [failed, fail] = useState(false);
  const initial = useRef(version.position);

  const { citations, content } = version;
  const sources = new Map(
    citations.map(({ sourceId, name }) => [sourceId, name.replace(/^\d+ · /, "")]),
  );
  const sourceLabels = new Map<string, string>();
  if (sources.size > 1) {
    const names = [...sources.values()];
    [...sources].forEach(([id, name], index) => {
      const duplicate = names.indexOf(name) !== names.lastIndexOf(name);
      sourceLabels.set(id, duplicate ? `Source ${index + 1} · ${name}` : name);
    });
  }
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
    const element = pane.current!;
    const position = initial.current;
    if (position) {
      const target = element.children[position.section] as HTMLElement;
      if (target)
        element.scrollTop =
          position.percent === 100
            ? element.scrollHeight
            : target.offsetTop + target.offsetHeight * position.fraction;
    }
    let last = element.scrollTop;
    let saved: Promise<unknown> = Promise.resolve();
    function record() {
      const top = element.scrollTop;
      if (top === last) return;
      last = top;
      const sections = Array.from(element.children) as HTMLElement[];
      const section = sections.findLastIndex((s) => s.offsetTop <= top + 0.5);
      const target = sections[section];
      if (!target) return;
      const distance = element.scrollHeight - element.clientHeight;
      const position: Position = {
        section,
        fraction: (top - target.offsetTop) / target.offsetHeight,
        percent:
          distance <= 0
            ? 0
            : distance - top <= 1
              ? 100
              : Math.floor((100 * top) / distance),
      };
      saved = library.guides
        .update(id, (guide) => {
          guide.versions[index].position = position;
          guide.progress = position.percent;
          guide.readingVersion = index;
        })
        .catch(() => fail(true));
    }
    element.addEventListener("scrollend", record);
    window.addEventListener("pagehide", record);
    return () => {
      record();
      element.removeEventListener("scrollend", record);
      window.removeEventListener("pagehide", record);
      void saved.then(() => library.db.close());
    };
  }, [owner, id, index]);
  return (
    <>
      {!!citations.length && (
        <button className="link w-fit text-sm" onClick={() => select("all")}>
          Citations
        </button>
      )}
      {failed && <p role="alert">Could not save your reading position.</p>}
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
          className="guide-text relative mx-auto min-w-0 overflow-y-auto text-base leading-[1.65]"
        >
          {blocks.map((block, i) => {
            const [heading, ...lines] = block.split(/\r?\n/);
            return (
              <section
                key={i}
                tabIndex={-1}
                className="grid gap-3 px-1 pt-7 pb-3 first:pt-1 last:pb-6 sm:px-3 -outline-offset-4"
              >
                <h2 className="m-0! text-xl! leading-snug">{heading}</h2>
                <SectionBody lines={lines} />
                {!!references[i].length && (
                  <div className="flex flex-wrap gap-1">
                    {references[i].map((j) => (
                      <button
                        key={j}
                        aria-label={"Citation " + (j + 1)}
                        className="link min-h-6 min-w-6 justify-center rounded px-1 text-xs!"
                        onClick={() => select(j)}
                      >
                        [{j + 1}]
                      </button>
                    ))}
                  </div>
                )}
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
                  <Evidence
                    key={i}
                    citation={c}
                    number={i + 1}
                    source={sourceLabels.get(c.sourceId)}
                  />
                ))
              ) : (
                <Evidence
                  citation={citations[selected]}
                  number={selected + 1}
                  source={sourceLabels.get(citations[selected].sourceId)}
                />
              )}
            </div>
          </dialog>
        )}
      </div>
    </>
  );
}
