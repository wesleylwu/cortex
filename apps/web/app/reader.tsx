import { useLayoutEffect, useRef, useState } from "react";
import {
  openLibrary,
  type SavedGuide,
  type Position,
  type Version,
} from "./library-store";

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
  const names = [...sources.values()];
  const sourceLabels = new Map(
    [...sources].map(([id, name], index) => [
      id,
      names.indexOf(name) === names.lastIndexOf(name)
        ? name
        : `Source ${index + 1} · ${name}`,
    ]),
  );
  const blocks = (version.sections ?? [content]).map((block) => {
    const [heading, ...lines] = block.split(/\r?\n/);
    return { heading, lines, references: new Map<string, string>() };
  });
  for (const { sourceId, name, section, slide, page } of citations) {
    const location = slide ? `slide ${slide}` : page ? `p. ${page}` : "";
    const source = sourceLabels.get(sourceId) ?? name;
    const label = location ? `${source} · ${location}` : source;
    blocks[section ?? 0]?.references.set(
      JSON.stringify([sourceId, location]),
      label,
    );
  }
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
      {failed && <p role="alert">Could not save your reading position.</p>}
      <div className="reader-layout">
        <details ref={contents} className="contents-list">
          <summary>Contents</summary>
          <nav aria-label="Contents">
            {blocks.map(({ heading }, i) => (
              <button
                key={i}
                onClick={() => {
                  const section = pane.current!.children[i] as HTMLElement;
                  if (!window.matchMedia("(min-width: 1024px)").matches)
                    contents.current!.open = false;
                  section.focus({ preventScroll: true });
                  pane.current!.scrollTop = section.offsetTop;
                }}
              >
                {i + 1}. {heading}
              </button>
            ))}
          </nav>
        </details>
        <div
          ref={pane}
          role="region"
          aria-label="Guide text"
          tabIndex={0}
          className="guide-text"
        >
          {blocks.map(({ heading, lines, references }, i) => (
            <section key={i} tabIndex={-1} className="guide-section">
              <h2>{heading}</h2>
              <SectionBody lines={lines} />
              {!!references.size && (
                <p className="guide-citations">
                  {[...references.values()].join(" • ")}
                </p>
              )}
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
