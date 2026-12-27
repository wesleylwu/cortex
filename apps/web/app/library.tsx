import {
  Archive,
  BookOpen,
  Clock,
  House,
  Keyboard,
  LibraryBig,
  FolderOpen,
  Pin,
  PanelLeftOpen,
  Plus,
  Search,
  Settings2,
  Star,
  Trash2,
} from "lucide-react";
import { useActionDialog } from "./action-dialog";
import { Button } from "./button";
import { Progress } from "./guides";
import { useRoute, visit } from "./routes";
import { Palette } from "./palette";
import { ActionMenu, ViewTabs } from "./controls";
import { EmptyFolder, GuideSkeleton, Notice } from "./status";
import { retentionDays, type Preset, type Preference } from "./snapshot";
import { Reader } from "./reader";
import { Creator, useGeneration, type CanvasDraft } from "./creator";
import { Courses, courseLabel } from "./courses";
import type { Course } from "./library-store";
import { commands, SidebarBrand, useSidebar } from "./navigation";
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
  ["Library", LibraryBig],
  ["Courses", FolderOpen],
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
  settings,
  name,
  email,
  syncStatus,
  signOut,
}: {
  settings: () => void;
  name: string;
  email: string;
  syncStatus: string;
  signOut: () => void;
  incoming?: { draft?: CanvasDraft; id: string };
  owner: string;
  token: string;
}) {
  const { confirmAction, requestText } = useActionDialog();
  const [canvas, setCanvas] = useState(incoming?.draft);
  const { section, id, params } = useRoute();
  const creating = section === "create";
  useEffect(() => {
    if (!creating) setCanvas(undefined);
  }, [creating]);
  const selected = section === "guides" ? id : "";
  const courseId = section === "courses" ? id : "";
  const directory = section === "courses" && !id;
  const [palette, showPalette] = useState(false);
  function select(id: string) {
    visit(id ? "/guides/" + encodeURIComponent(id) : "/library");
  }
  function chooseCourse(course: Course) {
    closeOnPhone();
    filter(empty);
    visit("/courses/" + encodeURIComponent(course.id));
  }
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
  const view =
    section === "library"
      ? destinations.find(([label]) => label === params.get("view"))?.[0]
      : undefined;
  const trash = view === "Trash";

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
  }, [owner, trash]);
  const course = byId.get(courseId);

  const tab =
    section === "home" || section === "account"
      ? "Home"
      : directory
        ? "Courses"
        : course?.archived
          ? "Archived"
          : (view ?? "Library");
  const home = tab === "Home";
  const activityView = home || tab === "Recent" || tab === "In progress";

  async function handleGuideAction(
    g: SavedGuide,
    action: Action | { courseId: string },
  ) {
    if (
      action === "Delete permanently" &&
      !(await confirmAction({
        title: "Delete guide?",
        warning: "Permanently delete " + g.title + " and all versions?",
        submit: "Delete permanently",
      }))
    )
      return;
    setError("");
    try {
      if (action === "Rename") {
        const title = await requestText({
          title: "Rename guide",
          field: "Guide title",
          initial: g.title,
          submit: "Save",
        });
        if (title) await applyGuideAction(owner, g.id, { title });
      } else await applyGuideAction(owner, g.id, action);
    } catch {
      setError("Could not save changes. Check browser storage and try again.");
    }
  }
  const empty = { query: "", course: "", term: "", from: "", to: "" };
  const scope = section + "/" + (courseId || view || "");
  const [savedFilters, setFilters] = useState({ scope, values: empty });
  const local = savedFilters.scope === scope ? savedFilters.values : empty;
  function filter(values: typeof empty) {
    setFilters({ scope, values });
  }
  function changeFilter(key: "course" | "term", value: string) {
    if (key === "course" && !trash) {
      const next = byId.get(value);
      if (!next && courseId) return navigate("Library");
      if (next && (courseId || !!next.archived !== (tab === "Archived")))
        return chooseCourse(next);
    }
    filter({ ...local, [key]: value });
  }
  const filters = { ...local, course: courseId || local.course };
  useEffect(() => {
    if (!snapshot) return;
    if (filters.term && !snapshot.courses.some((c) => c.term === filters.term))
      filter({ ...local, term: "" });
  }, [snapshot, filters.term]);
  const [sort, order] = useState("Newest");
  const [grid, toggleGrid] = useState(false);
  const query = filters.query.trim().toLowerCase();
  const results = (items ?? [])
    .filter((g) => {
      if (
        (!trash && !!g.archived !== (tab === "Archived")) ||
        (tab === "In progress" && !(g.progress > 0 && g.progress < 100)) ||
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
      activityView
        ? recent(b) - recent(a)
        : Number(!!b.pinned) - Number(!!a.pinned) ||
          (sort === "Title"
            ? a.title.localeCompare(b.title)
            : sort === "Newest"
              ? b.created - a.created
              : a.created - b.created),
    );
  const generation = useGeneration(owner, token, (id) => {
    select(id);
  });
  const guide = items?.find((g) => g.id === selected);
  const { expanded = true, expand, closeOnPhone } = useSidebar();
  const sidebar = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const help = useRef<HTMLDialogElement>(null);

  function toggleSidebar() {
    expand((current) => !current);
    requestAnimationFrame(() => sidebar.current?.focus());
  }

  function navigate(
    destination: (typeof commands)[number] | "Archived" | "In progress",
  ) {
    closeOnPhone();
    switch (destination) {
      case "Keyboard shortcuts":
        requestAnimationFrame(() => help.current?.showModal());
        break;
      case "Create study guide":
        visit(
          "/create" +
            (filters.course
              ? "?course=" + encodeURIComponent(filters.course)
              : ""),
        );
        break;
      case "Settings":
        settings();
        break;
      default:
        filter(empty);
        visit(
          destination === "Courses"
            ? "/courses"
            : destination === "Home"
              ? "/home"
              : destination === "Library"
                ? "/library"
                : "/library?view=" + encodeURIComponent(destination),
        );
    }
  }

  useEffect(() => {
    if (!snapshot) return;
    function onKey(e: KeyboardEvent) {
      if (document.querySelector('[role="dialog"],[role="menu"]')) return;
      if (e.isComposing || e.altKey || e.repeat || help.current?.open) return;
      const key = e.key.toLowerCase();
      if (e.metaKey || e.ctrlKey) {
        if (key === "k") {
          e.preventDefault();
          closeOnPhone();
          showPalette(true);
        } else if (key === "/") {
          e.preventDefault();
          help.current?.showModal();
        }
        return;
      }
      if (creating || guide) return;
      if (key === "escape" && e.target === search.current) {
        setFilters((current) => ({
          ...current,
          values: { ...current.values, query: "" },
        }));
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
        navigate("Create study guide");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [creating, guide, snapshot, filters.course, scope]);

  function openGuide(guide: SavedGuide) {
    select(guide.id);
    if (guide.trashed === undefined) void handleGuideAction(guide, "Open");
  }
  const globalSearch = (
    <Palette
      open={palette}
      setOpen={showPalette}
      go={navigate}
      guides={(items ?? [])
        .filter((g) => g.trashed === undefined)
        .sort((a, b) => recent(b) - recent(a))
        .map((g) => ({
          label: g.title,
          run: () => openGuide(g),
        }))}
      courses={ranked.map((c) => ({
        label: courseLabel(c),
        run: () => chooseCourse(c),
      }))}
    />
  );
  const notices = (
    <>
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
      {error && <p role="alert">{error}</p>}
      <Notice {...generation.notice} />
      {generation.error && <p role="alert">{generation.error}</p>}
      {generation.pending && (
        <button onClick={generation.cancel}>Cancel generation</button>
      )}
    </>
  );
  if (creating && !snapshot)
    return (
      <>
        {notices}
        {!error && <GuideSkeleton />}
      </>
    );
  if (creating || guide)
    return (
      <section
        aria-label="Study guides"
        className="mx-auto max-w-6xl p-5 grid gap-4 wrap-anywhere"
      >
        <div className="flex gap-4 flex-wrap items-center">
          <button className="link" onClick={() => select("")}>
            Back to workspace
          </button>
          {globalSearch}
          <small>{syncStatus}</small>
          <button className="ml-auto" onClick={signOut}>
            Sign out
          </button>
        </div>
        {notices}
        {creating ? (
          <Creator
            key={params.get("course")}
            presets={snapshot?.presets ?? []}
            canvas={canvas}
            owner={owner}
            generation={generation}
            courses={courses.filter((c) => !c.archived)}
            initial={params.get("course") ?? ""}
            close={(id) => {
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
  const initials = (name || email)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const profileActions = [
    { label: "Account settings", select: settings },
    { label: "Sign out", select: signOut },
  ];
  const cards = home || grid;
  return (
    <section
      aria-label="Study guides"
      className="workspace personal wrap-anywhere"
      data-expanded={expanded}
    >
      <nav
        hidden={!expanded}

        aria-label="Library sidebar"
      >
        <SidebarBrand
          toggleRef={expanded ? sidebar : undefined}
          close={toggleSidebar}
        />
        <Button
          disabled={!snapshot}
          onClick={() => navigate("Create study guide")}
        >
          <Plus />
          Create study guide
        </Button>
        {destinations.map(([destination, Icon]) => {
          const active =
            courseId && !course?.archived
              ? destination === "Courses"
              : tab === destination;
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
        {!directory && (
          <Courses owner={owner} courses={ranked} choose={chooseCourse} />
        )}

        <div className="mt-auto">
          <hr />
          <button onClick={() => navigate("Settings")}>
            <Settings2 />
            Settings
          </button>
          <ActionMenu items={profileActions}>
            <button aria-label="Account menu">
              <span className="avatar">{initials}</span>
              <span className="truncate">{name || email}</span>
            </button>
          </ActionMenu>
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
          {globalSearch}
          <ActionMenu items={profileActions}>
            <button aria-label="Profile menu">
              <span className="avatar">{initials}</span>
            </button>
          </ActionMenu>
          <button
            aria-label="Keyboard shortcuts"
            onClick={() => help.current?.showModal()}
          >
            <Keyboard />
          </button>
          <label>
            Theme{" "}
            <select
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
          <small>{syncStatus}</small>
          <h1>
            {course
              ? courseLabel(course)
              : home
                ? name
                  ? "Welcome back, " + name
                  : "Welcome back"
                : tab}
          </h1>
          <p>
            {home
              ? "Pick up where you left off."
              : "Offline outlines, files and drafts stay on this device. Other guides and citation excerpts sync to your account."}
          </p>
          {home && params.get("connect") === "canvas" && (
            <section className="account-card p-5 my-4">
              <h2 className="mt-0!">Connect Canvas</h2>
              <p>
                Keep this tab open. In the Cortex Chrome extension, select
                materials from UCR Canvas Modules, choose Connect account and
                verify {email} before transferring.
              </p>
              <button className="link" onClick={() => visit("/home", true)}>
                Dismiss
              </button>
            </section>
          )}
          {directory ? (
            <Courses owner={owner} courses={ranked} choose={chooseCourse} />
          ) : section === "guides" || (courseId && !course) ? (
            <div className="empty">
              {snapshot ? (
                <p>
                  This item isn’t available on this device. Check sync or open
                  your library.
                </p>
              ) : (
                <GuideSkeleton />
              )}
              <Button onClick={() => select("")}>Open library</Button>
            </div>
          ) : (
            <>
              {!home && (
                <label className="flex gap-2 items-center my-4">
                  <Search />
                  <input
                    ref={search}
                    type="search"
                    aria-label="Search library"
                    placeholder="Search library"
                    className="border rounded-xl p-3"
                    value={filters.query}
                    onChange={(e) =>
                      filter({ ...local, query: e.target.value })
                    }
                  />
                </label>
              )}
              {trash && (
                <p>
                  Guides are permanently deleted after {retentionDays} days.
                </p>
              )}
              {activityView ? (
                <h2>
                  {query
                    ? "Search results"
                    : home
                      ? "Continue studying"
                      : "Study guides"}
                </h2>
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
                          onChange={(e) => changeFilter(key, e.target.value)}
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
                            filter({ ...local, [key]: e.target.value })
                          }
                        />
                      </label>
                    ))}
                    <button
                      className="link"
                      onClick={() => {
                        filter(empty);
                        if (courseId) visit("/library");
                      }}
                    >
                      Clear filters
                    </button>
                  </div>
                  <ViewTabs
                    options={["List", "Grid"]}
                    value={grid ? "Grid" : "List"}
                    change={(v) => toggleGrid(v === "Grid")}
                  >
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
                  </ViewTabs>
                </>
              )}
              <div className={cards ? "cards" : "rows guide-list"}>
                {results.map((g) => (
                  <article
                    className="saved-guide lavender min-w-0"
                    key={g.id}
                    style={
                      { "--bar": g.color ?? "#7953cd" } as React.CSSProperties
                    }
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
                          onClick={() => openGuide(g)}
                        >
                          {g.title}
                        </button>
                      </h3>
                      <small>
                        {new Date(g.created).toLocaleDateString()}
                        {activityView && (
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
                      <Progress progress={g.progress} />
                      <div className="guide-tools flex gap-3 flex-wrap">
                        {!trash && (
                          <label>
                            Move guide{" "}
                            <select
                              className="max-w-full"
                              value={g.courseId}
                              onChange={(e) =>
                                handleGuideAction(g, {
                                  courseId: e.target.value,
                                })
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
                    {query
                      ? "No matching guides"
                      : activityView
                        ? items.length
                          ? "Nothing here yet. Check Library or Archived."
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
              {!error && !items && <GuideSkeleton />}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
