import React, { useState } from "react";
import {
  Home,
  Library,
  Star,
  Leaf,
  Atom,
  Dna,
  Sun,
  Moon,
  Search,
  ArrowRight,
  Plus,
  BookOpen,
} from "lucide-react";
import { Brand } from "./Brand";
import { sourcesFor, type Guide } from "./guide";
import art from "./study.svg";

interface CardProps {
  guide: Guide;
  index: number;
  favorite: boolean;
  understood: number;
  onFavorite: () => void;
  onOpen: () => void;
}
export function GuideCard({
  guide,
  index,
  favorite,
  understood,
  onFavorite,
  onOpen,
}: CardProps) {
  const Icon = [Leaf, Dna, Atom][index % 3];
  const count = sourcesFor(guide).length;
  return (
    <article className={"tile tint" + (index % 3)}>
      <button className="main" onClick={onOpen}>
        <Icon aria-hidden />
        <small>{guide.course}</small>
        <b>{guide.title}</b>
        <span>
          {count} {count === 1 ? "source" : "sources"} · {understood}/
          {guide.sections.length} understood
        </span>
      </button>
      <button
        aria-label={"Favorite " + guide.title}
        aria-pressed={favorite}
        onClick={onFavorite}
      >
        <Star fill={favorite ? "#f8bc54" : "none"} />
      </button>
    </article>
  );
}
interface Props {
  guides: Guide[];
  recent?: Guide;
  name?: string;
  dark: boolean;
  onTheme: () => void;
  onOpen: (guide: Guide) => void;
  onCreate?: () => void;
  favorites: ReadonlySet<string>;
  onFavorite: (id: string) => void;
  understood: (guide: Guide) => number;
  sample?: boolean;
  onSample: () => void;
}
export function Dashboard(p: Props) {
  const [view, setView] = useState("Home");
  const [query, setQuery] = useState("");
  const courses = [...new Set(p.guides.map((g) => g.course))];
  const links = [
    { id: "Home", icon: Home },
    { id: "Library", icon: Library },
    { id: "Favorites", icon: Star },
    ...courses.map((course) => ({ id: "course/" + course, icon: Leaf })),
  ];
  const term = query.trim().toLowerCase();
  const visible = p.guides.filter(
    (g) =>
      (view !== "Favorites" || p.favorites.has(g.id)) &&
      (!view.startsWith("course/") || view === "course/" + g.course) &&
      [g.title, g.course].some((t) => t.toLowerCase().includes(term)),
  );
  const hero = view === "Home" && !term;
  const resume = p.recent;
  return (
    <div className="layout">
      <nav aria-label="Workspace">
        <Brand />
        {links.map(({ id, icon: Icon }) => (
          <button
            key={id}
            aria-current={view === id ? "page" : undefined}
            className={view === id ? "active" : ""}
            onClick={() => {
              setView(id);
              setQuery("");
            }}
          >
            <Icon />
            {id.replace(/^course\//, "")}
          </button>
        ))}
        <button onClick={p.onTheme}>
          {p.dark ? <Sun /> : <Moon />}
          {p.dark ? "Light" : "Dark"} mode
        </button>
      </nav>
      <main>
        <header>
          <label>
            <Search />
            <input
              type="search"
              aria-label="Search guides"
              placeholder="Search guides"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {p.onCreate && (
            <button className="primary" onClick={p.onCreate}>
              <Plus />
              New guide
            </button>
          )}
          {!p.sample && p.guides.length > 0 && (
            <button onClick={p.onSample}>Explore sample guides</button>
          )}
          {p.sample && (
            <button onClick={p.onSample}>Exit sample library</button>
          )}
        </header>
        <h1>
          {view === "Home"
            ? p.name
              ? "Welcome back, " + p.name
              : "Welcome to Cortex"
            : view.replace(/^course\//, "")}
        </h1>
        {hero && (
          <section className="hero">
            <div>
              {resume ? (
                <>
                  <small>CONTINUE STUDYING</small>
                  <h2>{resume.title}</h2>
                  <button className="primary" onClick={() => p.onOpen(resume)}>
                    Resume studying <ArrowRight />
                  </button>
                </>
              ) : (
                <>
                  <small>YOUR STUDY WORKSPACE</small>
                  <h2>Explore your first study guide</h2>
                  <p>
                    Try a sample library while Canvas integration is in
                    development.
                  </p>
                  <button className="primary" onClick={p.onSample}>
                    <BookOpen />
                    Explore sample guides
                  </button>
                </>
              )}
            </div>
            <img alt="" src={art} />
          </section>
        )}
        <h2>{term ? "Search results" : "Study guides"}</h2>
        <div className="grid">
          {visible.map((g) => (
            <GuideCard
              key={g.id}
              guide={g}
              index={p.guides.indexOf(g)}
              favorite={p.favorites.has(g.id)}
              understood={p.understood(g)}
              onFavorite={() => p.onFavorite(g.id)}
              onOpen={() => p.onOpen(g)}
            />
          ))}
        </div>
        {!visible.length && (
          <p role="status">
            {term
              ? "No matches. Try another title or course."
              : view === "Favorites"
                ? "Star a guide to find it here."
                : "No saved guides yet."}
          </p>
        )}
      </main>
    </div>
  );
}
