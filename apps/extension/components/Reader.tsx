import React, { useState } from "react";
import { Check, ChevronLeft, Maximize, Minimize, X } from "lucide-react";
import { Brand } from "./Brand";
import { sourcesFor, type Guide, type Section } from "./guide";
interface Props {
  guide: Guide;
  understood: ReadonlySet<string>;
  onToggle: (sectionId: string) => void;
  onBack: () => void;
  sample?: boolean;
}
export function Reader({ guide, understood, onToggle, onBack, sample }: Props) {
  const [focus, setFocus] = useState(false);
  const [evidence, setEvidence] = useState<Section["citations"][number]>();
  const sources = sourcesFor(guide);
  function show(citation: NonNullable<typeof evidence>) {
    setFocus(false);
    setEvidence(citation);
  }
  return (
    <>
      <header className="top">
        <button onClick={onBack}>
          <ChevronLeft />
          Dashboard
        </button>
        <Brand />
        <button aria-pressed={focus} onClick={() => setFocus(!focus)}>
          {focus ? <Minimize /> : <Maximize />}
          {focus ? "Exit focus" : "Focus"}
        </button>
      </header>
      <div className="reader">
        {!focus && (
          <aside aria-label="Contents">
            <small>CONTENTS</small>
            {guide.sections.map((s) => (
              <a key={s.id} href={"#part-" + s.id}>
                {s.title}
              </a>
            ))}
          </aside>
        )}
        <main>
          <small>
            {guide.course} /{" "}
            {sample ? "SAMPLE GUIDE" : (guide.mode ?? "STUDY GUIDE")}
          </small>
          <h1>{guide.title}</h1>
          {guide.sections.map((s) => (
            <section key={s.id} id={"part-" + s.id}>
              <h2>{s.title}</h2>
              <p>
                {s.text}{" "}
                {s.citations.map((citation, i) => (
                  <button
                    key={i}
                    className="cite"
                    onClick={() => show(citation)}
                  >
                    [
                    {sources.findIndex((src) => src.id === citation.source.id) +
                      1}
                    ]
                  </button>
                ))}
              </p>
              {s.supplement && (
                <blockquote>
                  <b>Additional AI explanation</b>
                  <br />
                  {s.supplement}
                </blockquote>
              )}
              {s.takeaway && (
                <blockquote>
                  <b>Key takeaway</b>
                  <br />
                  {s.takeaway}
                </blockquote>
              )}
              {s.practice && (
                <details>
                  <summary>{s.practice.question}</summary>
                  {s.practice.answer}
                </details>
              )}
              <button
                aria-pressed={understood.has(s.id)}
                className={understood.has(s.id) ? "active" : ""}
                onClick={() => onToggle(s.id)}
              >
                <Check />
                {understood.has(s.id) ? "Understood" : "Mark understood"}
              </button>
            </section>
          ))}
        </main>
        {!focus && (
          <aside aria-label="Sources" className={evidence ? "evidence" : ""}>
            <small>SOURCES</small>
            {evidence && (
              <section aria-live="polite">
                <button
                  aria-label="Close evidence"
                  onClick={() => setEvidence(undefined)}
                >
                  <X />
                </button>
                <b>{evidence.source.title}</b>
                <p>{evidence.location}</p>“{evidence.excerpt}”
              </section>
            )}
            {sources.map((src, i) => (
              <button
                key={src.id}
                onClick={() =>
                  show(
                    guide.sections
                      .flatMap((s) => s.citations)
                      .find((c) => c.source.id === src.id)!,
                  )
                }
              >
                [{i + 1}] {src.title}
              </button>
            ))}
          </aside>
        )}
      </div>
    </>
  );
}
