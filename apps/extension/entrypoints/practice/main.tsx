import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { Brand } from "../../components/Brand";
import { Extraction } from "../../components/Extraction";
import { pageMaterials } from "../../canvas/discovery";
import type { Source } from "../../extraction/sources";
import "@fontsource-variable/inter";
import "../sidepanel/panel.css";
import "./practice.css";

import { GuideSettings } from "../../components/ResourceSelection";
import { defaults } from "../../canvas/panel";
const pdfMode = new URLSearchParams(location.search).has("pdf");
if (pdfMode) document.title = "Cortex · Study PDFs";
const notes = pageMaterials(
  "<h2>Photosynthesis</h2><p>Plants use light energy to build sugars from carbon dioxide and water.</p><p>Compare where the light reactions and the Calvin cycle occur.</p>",
  location.href,
  "101",
);
const page: Source = {
  key: "notes",
  title: "Lecture notes",
  kind: "page",
  text: notes.text,
  href: location.href,
};
const restricted: Source = {
  key: "blocked",
  title: "Restricted reading",
  kind: "file",
  href: "",
  issue: "Simulated access restriction. Other selections can still be read.",
};
async function fixture(
  key: string,
  title: string,
  kind: "slides" | "file",
): Promise<Source> {
  const href = new URL("/practice/" + key + ".pdf", location.href).href;
  const response = await fetch(href);
  if (!response.ok) throw Error("Missing local PDF");
  return {
    key,
    title,
    kind,
    href,
    localFile: new File([await response.blob()], key + ".pdf", {
      type: "application/pdf",
    }),
  };
}
function Practice({ samples }: { samples: Source[] }) {
  const [settings, setSettings] = useState(defaults());
  const [files, setFiles] = useState<Source[]>([]);
  const [selected, setSelected] = useState<string[]>(
    pdfMode ? [] : ["notes", "reading", "slides"],
  );
  const materials = pdfMode
    ? files.map((file, i) => ({ ...file, title: i + 1 + " · " + file.title }))
    : [page, ...samples, restricted, ...files];
  const list = materials.filter((item) => selected.includes(item.key));
  function toggle(key: string) {
    setSelected((old) =>
      old.includes(key) ? old.filter((k) => k !== key) : [...old, key],
    );
  }
  return (
    <main>
      <header>
        <Brand />
        <small>{pdfMode ? "STUDY PDFS" : "PRACTICE COURSE"}</small>
      </header>
      {pdfMode ? (
        <section>
          <small>LOCAL EXTRACTION</small>
          <h1>Study your PDFs</h1>
          <p>
            Choose one or more PDFs and preview the text before creating a
            guide. Keep private coursework offline. Gemini is available only for
            public or synthetic material.
          </p>
        </section>
      ) : (
        <section>
          <small>BIOLOGY 101 · SAMPLE COURSE</small>
          <h1>How plants capture energy</h1>
          <p>
            Choose materials, then extract their text below. The notes and PDFs
            are fictional. No Canvas account or Google sign-in is needed.
          </p>
        </section>
      )}
      {!!materials.length && (
        <section>
          <div className="row">
            <h2>Materials</h2>
            <button
              onClick={() =>
                setSelected(selected.length ? [] : materials.map((m) => m.key))
              }
            >
              {selected.length ? "Clear all" : "Select all"}
            </button>
          </div>
          {materials.map((item) => (
            <div className="row material" key={item.key}>
              <label>
                <input
                  type="checkbox"
                  checked={selected.includes(item.key)}
                  onChange={() => toggle(item.key)}
                />
                {item.title}
              </label>
              {samples.includes(item) && (
                <a href={item.href} target="_blank" rel="noopener">
                  Original ↗
                </a>
              )}
              {files.some((f) => f.key === item.key) && (
                <button
                  onClick={() => {
                    setFiles(files.filter((f) => f !== item));
                    setSelected(selected.filter((k) => k !== item.key));
                  }}
                >
                  Remove
                </button>
              )}
            </div>
          ))}
          {!pdfMode && (
            <p>Select the restricted reading to simulate a failed download.</p>
          )}
        </section>
      )}
      <section>
        <label>
          {pdfMode ? "Choose PDFs" : "Try your own PDFs"}
          <input
            type="file"
            accept="application/pdf,.pdf"
            multiple
            onChange={(e) => {
              const added = Array.from(
                e.target.files ?? [],
                (file): Source => ({
                  key: crypto.randomUUID(),
                  title: file.name,
                  kind: "file",
                  href: "",
                  localFile: file,
                }),
              );
              setFiles((old) => [...old, ...added]);
              setSelected((old) => [...old, ...added.map((f) => f.key)]);
              e.target.value = "";
            }}
          />
        </label>
        <p>PDF files stay in this tab. Reload to clear them.</p>
      </section>
      <GuideSettings settings={settings} onChange={setSettings} />
      <Extraction
        settings={settings}
        course={pdfMode ? "Uploaded PDFs" : "BIOLOGY 101"}
        pdfMode={pdfMode}
        practice={!pdfMode}
        key={JSON.stringify(list.map((s) => [s.key, s.title]))}
        list={list}
        busy={false}
      />
    </main>
  );
}
const root = createRoot(document.getElementById("root")!);
if (pdfMode) root.render(<Practice samples={[]} />);
else
  Promise.all([
    fixture("reading", "Chloroplasts · 2-page PDF", "file"),
    fixture("slides", "Photosynthesis · 3 slides", "slides"),
  ])
    .then((samples) => root.render(<Practice samples={samples} />))
    .catch(() =>
      root.render(
        <p>Sample PDFs unavailable. Reload the extension and try again.</p>,
      ),
    );
