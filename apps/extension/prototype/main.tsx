// Prototype question: which library layout makes resuming study easiest? ?variant=A, B or C.
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Brain,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Home,
  Star,
  Library,
  Search,
  Plus,
  ArrowRight,
  Check,
  FileText,
  Layers,
  Leaf,
  Atom,
  Dna,
  Sun,
  Moon,
  Maximize,
  Minimize,
  X,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";

const files = [
  "Cell division · slides.pdf",
  "Lecture notes",
  "Mitosis checkpoint slides.pdf",
  "Genetics primer.pdf",
  "DNA structure.pdf",
  "Restricted reading.pdf",
];
const groups = [
  [0, 1, 2, 5],
  [3, 4],
];
const chapters = [
  [
    "Cell division",
    "Mitosis separates duplicated chromosomes into two nuclei.",
    "The two daughter nuclei normally receive identical sets of chromosomes.",
    "What separates during mitosis?",
    "Sister chromatids.",
  ],
  [
    "The cell cycle",
    "DNA replication takes place during S phase.",
    "The cell copies its DNA before entering mitosis.",
    "When does replication occur?",
    "During S phase.",
  ],
  [
    "Cell cycle checkpoints",
    "The spindle checkpoint delays separation until chromosomes are attached correctly.",
    "Chromosome attachment is checked before anaphase.",
    "What does the checkpoint protect against?",
    "Unequal chromosome distribution.",
  ],
  [
    "Mendelian genetics",
    "An offspring inherits one allele per gene from each parent.",
    "Alleles separate during gamete formation.",
    "How many alleles does each parent contribute?",
    "One per gene in this example.",
  ],
  [
    "DNA structure",
    "Complementary bases pair across the two strands of DNA.",
    "Adenine pairs with thymine and guanine pairs with cytosine.",
    "Which base pairs with adenine?",
    "Thymine.",
  ],
];
const stages = [
  "Collecting materials",
  "Extracting content",
  "Identifying key concepts",
  "Writing your guide",
  "Checking citations",
];
const initial = [
  { title: "Cell division & the cell cycle", ids: [0, 1, 2] },
  { title: "Mendelian genetics", ids: [3] },
  { title: "DNA structure", ids: [4] },
];
const variants = ["A", "B", "C"];
function App() {
  const [v, V] = useState(
    variants.indexOf(
      new URLSearchParams(location.search).get("variant") || "A",
    ) < 0
      ? 0
      : variants.indexOf(
          new URLSearchParams(location.search).get("variant") || "A",
        ),
  );
  const [page, P] = useState("Home"),
    [dark, D] = useState(false),
    [q, Q] = useState(""),
    [stars, S] = useState([1]),
    [guides, G] = useState(initial),
    [idx, I] = useState(0);
  const [sel, T] = useState<number[]>([]),
    [note, N] = useState(""),
    [step, H] = useState(0),
    [cite, C] = useState(-1),
    [focus, F] = useState(false),
    [marks, M] = useState<string[]>([]);
  const guide = guides[idx],
    ready = sel.filter((i) => i !== 5).sort();
  function go(p: string) {
    P(p);
    Q("");
    window.scrollTo(0, 0);
  }
  function open(i: number) {
    I(i);
    C(-1);
    F(false);
    go("Reader");
  }
  function cycle(n: number) {
    const next = (v + n + 3) % 3;
    V(next);
    history.replaceState({}, "", "?variant=" + variants[next]);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (e.target as HTMLElement).closest(
          "input,textarea,select,[contenteditable]",
        )
      )
        return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft")
        cycle(e.key === "ArrowRight" ? 1 : -1);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [v]);
  useEffect(() => {
    if (page !== "Progress") return;
    const id = setTimeout(() => {
      if (step < 4) H(step + 1);
      else {
        G([
          ...guides,
          { title: chapters[ready[0]][0] + " review", ids: ready },
        ]);
        open(guides.length);
      }
    }, 900);
    return () => clearTimeout(id);
  }, [page, step]);
  const brand = (
    <strong className="brand">
      <Brain />
      Cortex
    </strong>
  );
  const home = ["Home", "Library", "Favorites", "BIOL 005A"].includes(page);
  const list = guides
    .map((g, i) => ({ ...g, i }))
    .filter(
      (g) =>
        (page !== "Favorites" || stars.includes(g.i)) &&
        g.title.toLowerCase().includes(q.toLowerCase()),
    );
  function tile(g: (typeof list)[number]) {
    const Icon = [Leaf, Dna, Atom][g.i % 3];
    return (
      <article key={g.i} className={"tile tint" + (g.i % 3)}>
        <button className="main" onClick={() => open(g.i)}>
          <Icon />
          <small>BIOL 005A</small>
          <b>{g.title}</b>
          <span>
            {g.ids.length} {g.ids.length === 1 ? "source" : "sources"} ·{" "}
            {g.ids.filter((id) => marks.includes(g.i + "-" + id)).length}/
            {g.ids.length} understood
          </span>
        </button>
        <button
          aria-label="Favorite"
          aria-pressed={stars.includes(g.i)}
          onClick={() =>
            S(
              stars.includes(g.i)
                ? stars.filter((i) => i !== g.i)
                : [...stars, g.i],
            )
          }
        >
          <Star fill={stars.includes(g.i) ? "#f8bc54" : "none"} />
        </button>
      </article>
    );
  }
  const nav = (
    <nav>
      {brand}
      {["Home", "Library", "Favorites", "BIOL 005A"].map((name, i) => {
        const Icon = [Home, Library, Star, Leaf][i];
        return (
          <button
            key={name}
            className={page === name ? "active" : ""}
            onClick={() => go(name)}
          >
            <Icon />
            {name}
          </button>
        );
      })}
      <button onClick={() => D(!dark)}>
        {dark ? <Sun /> : <Moon />} {dark ? "Light" : "Dark"} mode
      </button>
    </nav>
  );
  const toolbar = (
    <header>
      <label>
        <Search />
        <input
          aria-label="Search guides"
          placeholder="Search guides"
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
      </label>
      <button className="primary" onClick={() => go("Canvas")}>
        <Plus />
        New guide
      </button>
    </header>
  );
  const cards = list.length ? list.map(tile) : <p>No guides here yet.</p>;
  const title = page === "Home" ? "Welcome back, Wesley" : page;
  const resume = (
    <button className="primary" onClick={() => open(idx)}>
      Resume studying <ArrowRight />
    </button>
  );
  function toggle(ids: number[]) {
    const all = ids.every((i) => sel.includes(i));
    T(
      all
        ? sel.filter((i) => !ids.includes(i))
        : [...new Set([...sel, ...ids])],
    );
  }
  function box(ids: number[], name: string, linked: number[] = []) {
    return (
      <label>
        <input
          type="checkbox"
          checked={ids.every((i) => sel.includes(i))}
          ref={(el) => {
            if (el)
              el.indeterminate =
                ids.some((i) => sel.includes(i)) &&
                !ids.every((i) => sel.includes(i));
          }}
          onChange={(event) =>
            toggle(event.target.checked ? [...ids, ...linked] : ids)
          }
        />
        {name}
      </label>
    );
  }
  return (
    <div className={dark ? "dark app" : "app"}>
      {home ? (
        <div className={"layout v" + v}>
          {nav}
          <main>
            {toolbar}
            {v === 0 ? (
              <>
                <h1>{title}</h1>
                {page === "Home" && !q && (
                  <section className="hero">
                    <div>
                      <small>CONTINUE STUDYING</small>
                      <h2>{guide.title}</h2>
                      {resume}
                    </div>
                    <img alt="" src="./art.svg" />
                  </section>
                )}
                <h2>{q ? "Search results" : "Study guides"}</h2>
                <div className="grid">{cards}</div>
              </>
            ) : v === 1 ? (
              <>
                <h1>{title}</h1>
                <div className="rows">{cards}</div>
              </>
            ) : (
              <div className="split">
                <section className="poster">
                  <img alt="" src="./art.svg" />
                  <small>LAST OPENED</small>
                  <h1>{guide.title}</h1>
                  {resume}
                </section>
                <div>
                  <h2>{title}</h2>
                  {cards}
                </div>
              </div>
            )}
          </main>
        </div>
      ) : page === "Progress" ? (
        <section className="progress">
          <Brain />
          <small>SIMULATED GENERATION</small>
          <h1>Building your guide</h1>
          <p>{ready.length} sources · BIOL 005A</p>
          <progress value={step + 1} max={5} />
          {stages.map((s, i) => (
            <p key={s} style={{ opacity: i > step ? 0.45 : 1 }}>
              {i < step ? "✓ " : i === step ? "● " : "○ "}
              {s}
            </p>
          ))}
          <button onClick={() => go("Select")}>Cancel</button>
        </section>
      ) : page === "Reader" ? (
        <>
          <header className="top">
            <button onClick={() => go("Home")}>
              <ChevronLeft />
              Dashboard
            </button>
            {brand}
            <button onClick={() => F(!focus)}>
              {focus ? <Minimize /> : <Maximize />}
              {focus ? "Exit focus" : "Focus"}
            </button>
          </header>
          <div className="reader">
            {!focus && (
              <aside>
                <small>CONTENTS</small>
                {guide.ids.map((i) => (
                  <a key={i} href={"#part" + i}>
                    {chapters[i][0]}
                  </a>
                ))}
              </aside>
            )}
            <main>
              <small>BIOL 005A / STUDY GUIDE</small>
              <h1>{guide.title}</h1>
              <p>Sample guide · {guide.ids.length} sources</p>
              {guide.ids.map((i, j) => {
                const k = idx + "-" + i;
                return (
                  <section key={i} id={"part" + i}>
                    <h2>{chapters[i][0]}</h2>
                    <p>
                      {chapters[i][1]}{" "}
                      <button
                        className="cite"
                        onClick={() => {
                          F(false);
                          C(i);
                        }}
                      >
                        [{j + 1}]
                      </button>
                    </p>
                    <blockquote>
                      <b>Key takeaway</b>
                      <br />
                      {chapters[i][2]}
                    </blockquote>
                    <details>
                      <summary>{chapters[i][3]}</summary>
                      {chapters[i][4]}
                    </details>
                    <button
                      className={marks.includes(k) ? "active" : ""}
                      onClick={() =>
                        M(
                          marks.includes(k)
                            ? marks.filter((x) => x !== k)
                            : [...marks, k],
                        )
                      }
                    >
                      <Check />
                      {marks.includes(k) ? "Understood" : "Mark understood"}
                    </button>
                  </section>
                );
              })}
            </main>
            {!focus && (
              <aside className={cite >= 0 ? "evidence" : ""}>
                <small>SOURCES</small>
                {guide.ids.map((i, j) => (
                  <button key={i} onClick={() => C(i)}>
                    [{j + 1}] {files[i]}
                  </button>
                ))}
                {cite >= 0 && (
                  <section>
                    <button aria-label="Close evidence" onClick={() => C(-1)}>
                      <X />
                    </button>
                    <b>{files[cite]}</b>
                    <p>
                      {cite === 1
                        ? "Canvas page"
                        : cite === 2
                          ? "Slide 8"
                          : "Page 4"}{" "}
                      · Sample excerpt
                    </p>
                    “{chapters[cite][2]}”
                  </section>
                )}
              </aside>
            )}
          </div>
        </>
      ) : (
        <>
          <header className="top">
            <button onClick={() => go("Home")}>
              <ChevronLeft />
              Dashboard
            </button>
            <b>Canvas preview · BIOL 005A</b>
          </header>
          <div className="canvas">
            <main>
              <small>BIOL 005A / MODULES</small>
              <h1>Course modules</h1>
              {page === "Canvas" ? (
                <button className="primary" onClick={() => go("Select")}>
                  <Brain />
                  Study with Cortex
                </button>
              ) : (
                box(
                  files.map((_, i) => i),
                  "Select all",
                )
              )}
              {groups.map((ids, n) => (
                <section key={n}>
                  <b>
                    {page === "Select"
                      ? box(ids, "Week " + (n + 1))
                      : "Week " + (n + 1)}{" "}
                    · {n ? "Genetics" : "Cell division"}
                  </b>
                  {ids.map((i) => (
                    <div key={i} className={i === 2 ? "nested" : ""}>
                      {i === 2 ? <Layers /> : <FileText />}
                      {page === "Select"
                        ? box([i], files[i], i === 1 ? [2] : [])
                        : files[i]}
                      {i === 2 && <small>Linked</small>}
                    </div>
                  ))}
                </section>
              ))}
            </main>
            {page === "Select" && (
              <aside>
                {brand}
                <h2>{ready.length} ready</h2>
                {sel.map((i) => (
                  <button key={i} onClick={() => toggle([i])}>
                    <X />
                    {files[i]}
                  </button>
                ))}
                {sel.includes(5) && (
                  <blockquote>
                    Access required. The restricted reading will be skipped.
                  </blockquote>
                )}
                <h3>Study instructions</h3>
                <textarea
                  aria-label="Study instructions"
                  placeholder="Focus on the main differences…"
                  value={note}
                  onChange={(e) => N(e.target.value)}
                />
                <p>
                  Preview only. Instructions are saved for this session. Sample
                  text stays the same.
                </p>
                <button
                  className="primary"
                  disabled={!ready.length}
                  onClick={() => {
                    H(0);
                    go("Progress");
                  }}
                >
                  Generate with {ready.length}{" "}
                  {ready.length === 1 ? "source" : "sources"} <ArrowRight />
                </button>
              </aside>
            )}
          </div>
        </>
      )}
      {import.meta.env.DEV && home && (
        <footer>
          <button aria-label="Previous layout" onClick={() => cycle(-1)}>
            <ChevronLeft />
          </button>
          {variants[v]} · {["Workspace", "List", "Spotlight"][v]}
          <button aria-label="Next layout" onClick={() => cycle(1)}>
            <ChevronRight />
          </button>
        </footer>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
