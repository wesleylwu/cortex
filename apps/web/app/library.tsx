import { Creator } from "./creator";
import { Courses, courseLabel } from "./courses";
import type { Course } from "./library-store";
import { useEffect, useState } from "react";
import { liveQuery } from "dexie";
import {
  applyGuideAction,
  retentionDays,
  purgeExpired,
  type Action,
  openLibrary,
  type SavedGuide,
} from "./library-store";

export function Library({ owner, token }: { owner: string; token: string }) {
  const [creating, create] = useState(false);
  const [snapshot, setItems] = useState<{
    items: SavedGuide[];
    courses: Course[];
  }>();
  const courses = snapshot?.courses ?? [];
  const byId = new Map(courses.map((c) => [c.id, c]));
  const items = snapshot?.items.map((g) => {
    const c = byId.get(g.courseId!);
    return {
      ...g,
      course: c?.name ?? g.course,
      term: c?.term ?? g.term,
      archived: c?.archived,
      color: c?.color,
    };
  });
  const recent = (g: SavedGuide) => g.opened ?? g.created;
  const activity = new Map<string, number>();
  for (const g of items ?? [])
    if (!g.trashed)
      activity.set(
        g.courseId!,
        Math.max(activity.get(g.courseId!) ?? 0, recent(g)),
      );
  const ranked = [...courses].sort(
    (a, b) =>
      Number(!!a.archived) - Number(!!b.archived) ||
      (activity.get(b.id) ?? 0) - (activity.get(a.id) ?? 0) ||
      a.name.localeCompare(b.name),
  );
  const [error, setError] = useState("");
  const [selected, select] = useState("");
  useEffect(() => {
    const { db, guides, courses } = openLibrary(owner);
    let active = true;
    const purge = () =>
      purgeExpired(guides).catch(
        () => active && setError("Could not empty expired trash."),
      );
    purge();
    const timer = setInterval(purge, 60000);
    const subscription = liveQuery(() =>
      db.transaction("r", guides, courses, async () => ({
        items: await guides.toArray(),
        courses: await courses.toArray(),
      })),
    ).subscribe({
      next: setItems,
      error: () =>
        setError(
          "Could not load your library. Check browser storage and reload.",
        ),
    });
    return () => {
      active = false;
      clearInterval(timer);
      subscription.unsubscribe();
      db.close();
    };
  }, [owner]);
  const [tab, setTab] = useState("All guides");
  const home = tab === "Home";
  const [feed, setFeed] = useState("Recent");
  const trash = tab === "Trash";
  async function handleGuideAction(
    g: SavedGuide,
    action: Action | { courseId: string },
  ) {
    if (
      action === "Delete permanently" &&
      !window.confirm("Permanently delete " + g.title + " and all versions?")
    )
      return;
    setError("");
    try {
      if (action === "Rename") {
        const title = window.prompt("Guide title", g.title)?.trim();
        if (title) await applyGuideAction(owner, g.id, { title });
      } else await applyGuideAction(owner, g.id, action);
    } catch {
      setError("Could not save changes. Check browser storage and try again.");
    }
  }
  const empty = { query: "", course: "", term: "", from: "", to: "" };
  const [filters, filter] = useState(empty);
  useEffect(() => {
    if (!snapshot) return;
    if (filters.term && !snapshot.courses.some((c) => c.term === filters.term))
      filter((current) => ({ ...current, term: "" }));
    const course = snapshot.courses.find((c) => c.id === filters.course);
    if (course && !trash) {
      if (course.archived) setTab("Archived");
      else if (tab === "Archived") setTab("All guides");
    }
  }, [snapshot, filters.course, filters.term, tab, trash]);
  const [sort, order] = useState("Newest");
  const [grid, toggleGrid] = useState(false);
  const query = filters.query.trim().toLowerCase();
  const results = (items ?? [])
    .filter((g) => {
      if (
        (!trash && !!g.archived !== (tab === "Archived")) ||
        (home &&
          feed === "In progress" &&
          !(g.progress > 0 && g.progress < 100)) ||
        (home && feed === "Favorites" && !g.favorite) ||
        trash !== (g.trashed !== undefined) ||
        (tab === "Favorites" && !g.favorite)
      )
        return false;
      const date = new Date(g.created).toLocaleDateString("sv-SE");
      return (
        (!filters.course || filters.course === g.courseId) &&
        (!filters.term || filters.term === g.term) &&
        date >= filters.from &&
        (!filters.to || date <= filters.to) &&
        [g.title, g.course, ...g.versions.map((v) => v.content)].some((text) =>
          text.toLowerCase().includes(query),
        )
      );
    })
    .sort((a, b) =>
      home
        ? recent(b) - recent(a)
        : Number(!!b.pinned) - Number(!!a.pinned) ||
          (sort === "Title"
            ? a.title.localeCompare(b.title)
            : sort === "Newest"
              ? b.created - a.created
              : a.created - b.created),
    );
  const guide = items?.find((g) => g.id === selected);
  return (
    <section
      aria-label="Study guides"
      className="grid gap-4 min-w-0 wrap-anywhere"
    >
      <h1>{home ? "Home" : "Library"}</h1>
      <p>Saved on this device only</p>
      {error && <p role="alert">{error}</p>}
      {creating ? (
        <Creator
          owner={owner}
          token={token}
          courses={courses.filter((c) => !c.archived)}
          initial={filters.course}
          close={(id) => {
            create(false);
            select(id ?? "");
          }}
        />
      ) : guide ? (
        <Reader guide={guide} close={() => select("")} />
      ) : (
        <div className="grid gap-6 md:grid-cols-[14rem_minmax(0,1fr)]">
          <Courses
            owner={owner}
            courses={ranked}
            choose={(c) => {
              filter({ ...empty, course: c.id });
              setTab(c.archived ? "Archived" : "All guides");
            }}
          />
          <div className="grid content-start gap-4 min-w-0">
            <button
              className="link justify-self-start"
              disabled={!snapshot}
              onClick={() => create(true)}
            >
              Create study guide
            </button>
            <div className="tabs flex-wrap">
              {[
                "Home",
                "All guides",
                ...(home ? [] : ["Favorites"]),
                "Archived",
                "Trash",
              ].map((t) => (
                <button
                  key={t}
                  aria-pressed={t === tab}
                  onClick={() => {
                    filter(empty);
                    setFeed("Recent");
                    setTab(t);
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
            {trash && (
              <p>Guides are permanently deleted after {retentionDays} days.</p>
            )}
            {home ? (
              <>
                <h2>{feed === "Recent" ? "Continue studying" : feed}</h2>
                <div className="tabs">
                  {["Recent", "In progress", "Favorites"].map((f) => (
                    <button
                      key={f}
                      aria-pressed={feed === f}
                      onClick={() => setFeed(f)}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <input
                  type="search"
                  className="border rounded-lg p-3"
                  aria-label="Search library"
                  placeholder="Search titles, courses and guide content"
                  value={filters.query}
                  onChange={(e) =>
                    filter({ ...filters, query: e.target.value })
                  }
                />
                <div className="library-filters flex flex-wrap items-end gap-3">
                  {(["course", "term"] as const).map((key) => (
                    <label className="capitalize" key={key}>
                      {key}
                      <select
                        aria-label={key === "course" ? "Course" : "Term"}
                        value={filters[key]}
                        onChange={(e) =>
                          filter({ ...filters, [key]: e.target.value })
                        }
                      >
                        <option value="">All {key}s</option>
                        {key === "course"
                          ? ranked.map((c) => (
                              <option key={c.id} value={c.id}>
                                {courses.filter((o) => o.name === c.name)
                                  .length > 1
                                  ? courseLabel(c)
                                  : c.name}
                              </option>
                            ))
                          : [...new Set(courses.map((c) => c.term))]
                              .sort()
                              .map((value) => (
                                <option key={value}>{value}</option>
                              ))}
                      </select>
                    </label>
                  ))}
                  {(["from", "to"] as const).map((key) => (
                    <label key={key}>
                      Created {key}
                      <input
                        type="date"
                        value={filters[key]}
                        onChange={(e) =>
                          filter({ ...filters, [key]: e.target.value })
                        }
                      />
                    </label>
                  ))}
                  <button className="link" onClick={() => filter(empty)}>
                    Clear filters
                  </button>
                </div>
                <div className="tabs flex-wrap">
                  <button
                    aria-pressed={!grid}
                    onClick={() => toggleGrid(false)}
                  >
                    List
                  </button>
                  <button aria-pressed={grid} onClick={() => toggleGrid(true)}>
                    Grid
                  </button>
                  <select
                    aria-label="Sort by"
                    className="ml-auto"
                    value={sort}
                    onChange={(e) => order(e.target.value)}
                  >
                    <option>Newest</option>
                    <option>Oldest</option>
                    <option>Title</option>
                  </select>
                </div>
              </>
            )}
            <div className={grid ? "cards" : "grid gap-3"}>
              {results.map((g) => (
                <article className="lavender min-w-0" key={g.id}>
                  <header style={{ borderLeft: "5px solid " + g.color }}>
                    {g.pinned && "Pinned · "}
                    {g.course} · {g.term}
                  </header>
                  <div className="p-4 grid gap-3">
                    <h3>
                      <button
                        className="text-left"
                        onClick={() => {
                          select(g.id);
                          if (!trash) void handleGuideAction(g, "Open");
                        }}
                      >
                        {g.title}
                      </button>
                    </h3>
                    <small>
                      {new Date(g.created).toLocaleDateString()} · {g.progress}%
                      read
                      {home && (
                        <>
                          {" "}
                          ·{" "}
                          {
                            new Set(
                              g.versions
                                .at(-1)
                                ?.citations.map((c) => c.sourceId),
                            ).size
                          }{" "}
                          cited sources ·{" "}
                          {g.opened
                            ? "Last opened " +
                              new Date(g.opened).toLocaleString()
                            : "Unopened"}
                        </>
                      )}
                    </small>
                    <div className="flex gap-3 flex-wrap">
                      {!trash && (
                        <label>
                          Move guide{" "}
                          <select
                            className="max-w-full"
                            value={g.courseId}
                            onChange={(e) =>
                              handleGuideAction(g, { courseId: e.target.value })
                            }
                          >
                            {ranked.map((c) => (
                              <option key={c.id} value={c.id}>
                                {courseLabel(c)}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      {(
                        (trash
                          ? ["Restore", "Delete permanently"]
                          : [
                              "Favorite",
                              "Pin",
                              "Rename",
                              "Duplicate",
                              "Move to trash",
                            ]) as Action[]
                      ).map((action) => (
                        <button
                          key={action}
                          onClick={() => handleGuideAction(g, action)}
                          className="aria-pressed:font-bold aria-pressed:underline"
                          aria-pressed={
                            action === "Favorite"
                              ? !!g.favorite
                              : action === "Pin"
                                ? !!g.pinned
                                : undefined
                          }
                        >
                          {action}
                        </button>
                      ))}
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {items && !results.length && (
              <p>
                {home
                  ? items.length
                    ? "Nothing here yet. Check All guides or Archived."
                    : courses.length
                      ? "Your first saved guide will appear here."
                      : "Create a course to organize your first guide."
                  : trash && !items.some((g) => g.trashed !== undefined)
                    ? "Trash is empty"
                    : items.length
                      ? "No matching guides"
                      : "No saved guides yet"}
              </p>
            )}
            {!error && !items && <p>Loading guides…</p>}
          </div>
        </div>
      )}
    </section>
  );
}

function Reader({ guide, close }: { guide: SavedGuide; close: () => void }) {
  const [index, setIndex] = useState(guide.versions.length - 1);
  const version = guide.versions[index];
  return (
    <>
      <button className="link" onClick={close}>
        Back to library
      </button>
      <h2>{guide.title}</h2>
      <select
        aria-label="Guide version"
        value={index}
        onChange={(e) => setIndex(Number(e.target.value))}
      >
        {guide.versions.map((_, i) => (
          <option key={i} value={i}>
            {i ? "Version " + (i + 1) : "Original guide"}
          </option>
        ))}
      </select>
      <div className="whitespace-pre-wrap">{version.content}</div>
      {!!version.citations.length && <h3>Citations</h3>}
      {version.citations.map((c, i) => (
        <blockquote key={i} className="border-l-2 pl-4">
          <strong>{c.claim}</strong>
          <p>
            {c.name} · {c.sourceId} · {c.revision}
            {c.page && " · Page " + c.page}
          </p>
          <small>Revision fingerprint · {c.fingerprint}</small>
          <div>{c.excerpt}</div>
          {c.url?.startsWith("https://") ? (
            <a
              className="underline"
              rel="noreferrer"
              target="_blank"
              href={c.url}
            >
              Open source
            </a>
          ) : (
            <small>Reconnect source to view the original file</small>
          )}
        </blockquote>
      ))}
    </>
  );
}
