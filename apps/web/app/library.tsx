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

export function Library({ owner }: { owner: string }) {
  const [items, setItems] = useState<SavedGuide[]>();
  const [error, setError] = useState("");
  const [selected, select] = useState("");
  useEffect(() => {
    const { db, guides } = openLibrary(owner);
    const purge = () =>
      purgeExpired(guides).catch(() =>
        setError("Could not empty expired trash."),
      );
    purge();
    const timer = setInterval(purge, 60000);
    const subscription = liveQuery(() => guides.toArray()).subscribe({
      next: setItems,
      error: () =>
        setError(
          "Could not load your library. Check browser storage and reload.",
        ),
    });
    return () => {
      clearInterval(timer);
      subscription.unsubscribe();
      db.close();
    };
  }, [owner]);
  const [tab, setTab] = useState("All guides");
  const trash = tab === "Trash";
  async function handleGuideAction(g: SavedGuide, action: Action) {
    const title =
      action === "Rename"
        ? window.prompt("Guide title", g.title)?.trim()
        : undefined;
    if (
      action === "Delete permanently" &&
      !window.confirm("Permanently delete " + g.title + " and all versions?")
    )
      return;
    setError("");
    try {
      await applyGuideAction(owner, g.id, action, title);
    } catch {
      setError("Could not save changes. Check browser storage and try again.");
    }
  }
  const empty = { query: "", course: "", term: "", from: "", to: "" };
  const [filters, filter] = useState(empty);
  const [sort, order] = useState("Newest");
  const [grid, toggleGrid] = useState(false);
  const query = filters.query.trim().toLowerCase();
  const results = (items ?? [])
    .filter((g) => {
      if (
        trash !== (g.trashed !== undefined) ||
        (tab === "Favorites" && !g.favorite)
      )
        return false;
      const date = new Date(g.created).toLocaleDateString("sv-SE");
      return (
        (!filters.course || filters.course === g.course) &&
        (!filters.term || filters.term === g.term) &&
        date >= filters.from &&
        (!filters.to || date <= filters.to) &&
        [g.title, g.course, ...g.versions.map((v) => v.content)].some((text) =>
          text.toLowerCase().includes(query),
        )
      );
    })
    .sort(
      (a, b) =>
        Number(!!b.pinned) - Number(!!a.pinned) ||
        (sort === "Title"
          ? a.title.localeCompare(b.title)
          : sort === "Newest"
            ? b.created - a.created
            : a.created - b.created),
    );
  const guide = items?.find((g) => g.id === selected);
  return (
    <section className="grid gap-4 min-w-0 wrap-anywhere">
      <h1>Library</h1>
      <p>Saved on this device only</p>
      {error && <p role="alert">{error}</p>}
      {guide ? (
        <Reader guide={guide} close={() => select("")} />
      ) : (
        <>
          <div className="tabs flex-wrap">
            {["All guides", "Favorites", "Trash"].map((t) => (
              <button
                key={t}
                aria-pressed={t === tab}
                onClick={() => {
                  filter(empty);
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
          <input
            type="search"
            className="border rounded-lg p-3"
            aria-label="Search library"
            placeholder="Search titles, courses and guide content"
            value={filters.query}
            onChange={(e) => filter({ ...filters, query: e.target.value })}
          />
          <div className="flex flex-wrap items-end gap-3">
            {(["course", "term"] as const).map((key) => (
              <label className="grid capitalize" key={key}>
                {key}
                <select
                  aria-label={key === "course" ? "Course" : "Term"}
                  value={filters[key]}
                  onChange={(e) =>
                    filter({ ...filters, [key]: e.target.value })
                  }
                >
                  <option value="">All {key}s</option>
                  {[...new Set(items?.map((g) => g[key]))]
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
                  className="block border p-2 rounded-lg"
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
            <button aria-pressed={!grid} onClick={() => toggleGrid(false)}>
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
          <div className={grid ? "cards" : "grid gap-3"}>
            {results.map((g) => (
              <article className="lavender min-w-0" key={g.id}>
                <header>
                  {g.pinned && "Pinned · "}
                  {g.course} · {g.term}
                </header>
                <div className="p-4 grid gap-3">
                  <h3>
                    <button className="text-left" onClick={() => select(g.id)}>
                      {g.title}
                    </button>
                  </h3>
                  <small>
                    {new Date(g.created).toLocaleDateString()} · {g.progress}%
                    read
                  </small>
                  <div className="flex gap-3 flex-wrap">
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
              {trash && !items.some((g) => g.trashed !== undefined)
                ? "Trash is empty"
                : items.length
                  ? "No matching guides"
                  : "No saved guides yet"}
            </p>
          )}
          {!error && !items && <p>Loading guides…</p>}
        </>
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
