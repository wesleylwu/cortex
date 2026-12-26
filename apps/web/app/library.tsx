import {
  Archive,
  BookOpen,
  Clock,
  House,
  Keyboard,
  LibraryBig,
  LogOut,
  Pin,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings2,
  Star,
  Trash2,
  UserRound,
} from "lucide-react";
import { Button } from "./button";
import { Progress } from "./guides";
import { EmptyFolder } from "./status";
import { retentionDays, type Preset, type Preference } from "./snapshot";
import { Reader } from "./reader";
import { Creator, useGeneration, type CanvasDraft } from "./creator";
import { Courses, courseLabel } from "./courses";
import type { Course } from "./library-store";
import { commands } from "./navigation";
import { useEffect, useState, useRef } from "react";
import { liveQuery } from "dexie";
import {
  applyGuideAction,
  purgeExpired,
  type Action,
  openLibrary,
  type SavedGuide,
} from "./library-store";

const destinations = [
  ["Home", House],
  ["All guides", LibraryBig],
  ["Recent", Clock],
  ["In progress", BookOpen],
  ["Favorites", Star],
  ["Archived", Archive],
  ["Trash", Trash2],
] as const;

export function Library({
  owner,
  token,
  incoming,
  back,
  email,
  syncStatus,
  signOut,
}: {
  back: () => void;
  email: string;
  syncStatus: string;
  signOut: () => void;
  incoming?: { draft?: CanvasDraft; id: string };
  owner: string;
  token: string;
}) {
  const [canvas, setCanvas] = useState(incoming?.draft);
  const [creating, create] = useState(!!canvas);
  const [snapshot, setItems] = useState<{
    theme?: Preference;
    presets: Preset[];
    items: SavedGuide[];
    courses: Course[];
  }>();
  useEffect(() => {
    document.documentElement.dataset.theme = snapshot?.theme?.value ?? "light";
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, [snapshot?.theme?.value]);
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
  const [selected, select] = useState(incoming?.id ?? "");
  useEffect(() => {
    const library = openLibrary(owner);
    const { db, guides, courses, preferences, settings } = library;
    let active = true;
    const purge = () =>
      purgeExpired(library).catch(
        () => active && setError("Could not empty expired trash."),
      );
    purge();
    const timer = setInterval(purge, 60000);
    const subscription = liveQuery(() =>
      db.transaction("r", guides, courses, preferences, settings, async () => ({
        theme: await preferences.get("theme"),
        presets: await settings.toArray(),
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
  const generation = useGeneration(owner, token, (id) => {
    setCanvas(undefined);
    create(false);
    select(id);
  });
  const guide = items?.find((g) => g.id === selected);
  const [expanded, expand] = useState(true);
  const sidebar = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const help = useRef<HTMLDialogElement>(null);
  const theme = useRef<HTMLSelectElement>(null);
  const coursePanel = useRef<HTMLElement>(null);
  useEffect(() => {
    const phone = matchMedia("(max-width: 760px)");
    const resize = () => expand(!phone.matches);
    resize();
    phone.addEventListener("change", resize);
    return () => phone.removeEventListener("change", resize);
  }, []);
  function closeOnPhone() {
    if (matchMedia("(max-width: 760px)").matches) expand(false);
  }
  function toggleSidebar() {
    expand((current) => !current);
    requestAnimationFrame(() => sidebar.current?.focus());
  }

  function navigate(
    destination:
      (typeof commands)[number] | "All guides" | "Archived" | "In progress",
  ) {
    filter(empty);
    closeOnPhone();
    switch (destination) {
      case "Keyboard shortcuts":
        help.current?.showModal();
        break;
      case "Create study guide":
        create(true);
        break;
      case "Settings":
        requestAnimationFrame(() => theme.current?.focus());
        break;
      case "Courses":
        expand(true);
        requestAnimationFrame(() => coursePanel.current?.focus());
        break;
      case "In progress":
        setTab("Home");
        setFeed(destination);
        break;
      case "Recent":
      case "Home":
        setTab("Home");
        setFeed("Recent");
        break;
      default:
        setTab(destination === "Library" ? "All guides" : destination);
    }
  }

  useEffect(() => {
    if (creating || guide || !snapshot) return;
    function onKey(e: KeyboardEvent) {
      if (e.isComposing || e.altKey || e.repeat || help.current?.open) return;
      const key = e.key.toLowerCase();
      if (e.metaKey || e.ctrlKey) {
        if (key === "k") {
          e.preventDefault();
          setTab("All guides");
          const focusSearch = () => {
            search.current?.focus();
            search.current?.select();
          };
          closeOnPhone();
          requestAnimationFrame(focusSearch);
        } else if (key === "/") {
          e.preventDefault();
          help.current?.showModal();
        }
        return;
      }
      if (key === "escape" && e.target === search.current) {
        filter((current) => ({ ...current, query: "" }));
        search.current?.blur();
        return;
      }
      if (
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable ||
          e.target.closest("input,textarea,select"))
      )
        return;
      if (key === "[") {
        toggleSidebar();
      }
      if (key === "n") {
        e.preventDefault();
        create(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [creating, guide, snapshot]);

  const notices = (
    <>
      {error && <p role="alert">{error}</p>}
      {generation.message && <p role="status">{generation.message}</p>}
      {generation.error && <p role="alert">{generation.error}</p>}
      {generation.pending && (
        <button onClick={generation.cancel}>Cancel generation</button>
      )}
    </>
  );
  if (creating || guide)
    return (
      <section
        aria-label="Study guides"
        className="mx-auto max-w-6xl p-5 grid gap-4 wrap-anywhere"
      >
        <div className="flex gap-4 flex-wrap items-center">
          <button className="link" onClick={back}>
            Back to account
          </button>
          <small>{syncStatus}</small>
          <button className="ml-auto" onClick={signOut}>
            Sign out
          </button>
        </div>
        {notices}
        {creating ? (
          <Creator
            presets={snapshot?.presets ?? []}
            canvas={canvas}
            owner={owner}
            generation={generation}
            courses={courses.filter((c) => !c.archived)}
            initial={filters.course}
            close={(id) => {
              setCanvas(undefined);
              create(false);
              select(id ?? "");
            }}
          />
        ) : (
          guide && (
            <Reader
              owner={owner}
              key={guide.id}
              guide={guide}
              close={() => select("")}
            />
          )
        )}
      </section>
    );
  const cards = home || grid;
  return (
    <section
      aria-label="Study guides"
      className="workspace personal wrap-anywhere"
      data-expanded={expanded}
    >
      <nav
        hidden={!expanded}
        ref={coursePanel}
        tabIndex={-1}
        aria-label="Library sidebar"
      >
        <div className="brand">
          <img width="32" height="32" src="/icon.svg" alt="" />
          cortex
          <button
            ref={expanded ? sidebar : undefined}
            className="ml-auto"
            aria-label="Close sidebar"
            aria-expanded={expanded}
            onClick={toggleSidebar}
          >
            <PanelLeftClose />
          </button>
        </div>
        <Button
          disabled={!snapshot}
          onClick={() => navigate("Create study guide")}
        >
          <Plus />
          Create study guide
        </Button>
        {destinations.map(([destination, Icon]) => {
          const active = home ? feed === destination : tab === destination;
          return (
            <button
              key={destination}
              aria-current={active ? "page" : undefined}
              aria-pressed={active}
              onClick={() => navigate(destination)}
            >
              <Icon />
              {destination}
            </button>
          );
        })}
        <hr />
        <Courses
          owner={owner}
          courses={ranked}
          choose={(c) => {
            closeOnPhone();
            filter({ ...empty, course: c.id });
            setTab(c.archived ? "Archived" : "All guides");
          }}
        />

        <div className="mt-auto">
          <hr />
          <button onClick={() => navigate("Settings")}>
            <Settings2 />
            Settings
          </button>
          <button onClick={back}>
            <UserRound />
            Back to account
          </button>
          <button onClick={signOut}>
            <LogOut />
            Sign out
          </button>
        </div>
      </nav>
      <div className="flex-1 min-w-0">
        <div className="toolbar">
          {!expanded && (
            <button
              aria-label="Open sidebar"
              aria-expanded={expanded}
              ref={sidebar}
              onClick={toggleSidebar}
            >
              <PanelLeftOpen />
            </button>
          )}
          <label>
            <Search />
            <input
              ref={search}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                const command = commands.find((c) => c.toLowerCase() === query);
                if (command) {
                  e.currentTarget.blur();
                  navigate(command);
                }
              }}
              type="search"
              aria-label="Search library"
              placeholder="Search guides"
              value={filters.query}
              onChange={(e) => filter({ ...filters, query: e.target.value })}
            />
            <kbd>⌘ K</kbd>
          </label>
          <button
            aria-label="Keyboard shortcuts"
            onClick={() => help.current?.showModal()}
          >
            <Keyboard />
          </button>
          <label>
            Theme{" "}
            <select
              ref={theme}
              value={snapshot?.theme?.value ?? "light"}
              onChange={async (e) => {
                const library = openLibrary(owner);
                try {
                  await library.preferences.put({
                    id: "theme",
                    value: e.target.value as Preference["value"],
                  });
                } catch {
                  setError("Could not save theme.");
                } finally {
                  library.db.close();
                }
              }}
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">System</option>
            </select>
          </label>
        </div>
        <div className="mx-auto max-w-[1240px] px-[5%] py-8">
          {notices}
          <small>
            {email}
            {syncStatus && " · " + syncStatus}
          </small>
          <h1>
            {home ? "Welcome back" : tab === "All guides" ? "Library" : tab}
          </h1>
          <p>
            {home
              ? "Pick up where you left off."
              : "Offline outlines, files and drafts stay on this device. Other guides and citation excerpts sync to your account."}
          </p>
          <dialog
            className="m-auto rounded-2xl p-6 max-w-sm bg-[var(--paper)] text-inherit open:grid gap-4 backdrop:bg-black/40"
            ref={help}
            aria-labelledby="shortcut-title"
          >
            <h2 id="shortcut-title">Keyboard shortcuts</h2>
            <p>⌘ or Ctrl + K opens search. Type a command and press Enter.</p>
            <p>{commands.join(" · ")}</p>
            <p>
              ⌘ or Ctrl + / opens shortcuts. [ toggles the sidebar. N creates a
              guide. Escape dismisses shortcuts or clears search.
            </p>
            <button className="link" onClick={() => help.current?.close()}>
              Close
            </button>
          </dialog>
          {trash && (
            <p>Guides are permanently deleted after {retentionDays} days.</p>
          )}
          {home ? (
            <h2>{feed === "Recent" ? "Continue studying" : feed}</h2>
          ) : (
            <>
              <div className="heading">
                <h2>{query ? "Search results" : "Study guides"}</h2>
              </div>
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
                              {courses.filter((o) => o.name === c.name).length >
                              1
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
            </>
          )}
          <div className={cards ? "cards" : "rows guide-list"}>
            {results.map((g) => (
              <article
                className="saved-guide lavender min-w-0"
                key={g.id}
                style={{ "--bar": g.color ?? "#7953cd" } as React.CSSProperties}
              >
                <header>
                  <BookOpen />
                  {g.localOnly && "This device only · "}
                  {g.pinned && "Pinned · "}
                  {g.course} · {g.term}
                </header>
                <div className="guide-body p-5">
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
                    {new Date(g.created).toLocaleDateString()}
                    {home && (
                      <>
                        {" "}
                        ·{" "}
                        {
                          new Set(
                            g.versions.at(-1)?.citations.map((c) => c.sourceId),
                          ).size
                        }{" "}
                        cited sources ·{" "}
                        {g.opened
                          ? "Last opened " + new Date(g.opened).toLocaleString()
                          : "Unopened"}
                      </>
                    )}
                  </small>
                  <Progress progress={g.progress} />
                  <div className="guide-tools flex gap-3 flex-wrap">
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
                        {action === "Favorite" && <Star />}
                        {action === "Pin" && <Pin />}
                        {action}
                      </button>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
          {items && !results.length && (
            <div className="empty">
              <EmptyFolder />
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
            </div>
          )}
          {!error && !items && <p>Loading guides…</p>}
        </div>
      </div>
    </section>
  );
}
