import { SettingsDialog, type AccountPanel } from "./settings-dialog";
import {
  Archive,
  BookOpen,
  Clock,
  House,
  Keyboard,
  LibraryBig,
  FolderOpen,
  ListFilter,
  PanelLeftOpen,
  Plus,
  Search,
  Settings2,
  Star,
  Trash2,
} from "lucide-react";
import { useActionDialog } from "./action-dialog";
import { Button } from "./button";
import { Dialog } from "radix-ui";
import {
  ContinueStudying,
  guideTabs,
  GuideCard,
  GuideActions,
  inProgress,
} from "./guides";
import { useRoute, visit } from "./routes";
import { Palette } from "./palette";
import { ActionMenu, ViewTabs } from "./controls";
import { EmptyFolder, GuideSkeleton, Notice } from "./status";
import { retentionDays, type Preset, type Preference } from "./snapshot";
import { Reader } from "./reader";
import { Creator, useGeneration, type CanvasDraft } from "./creator";
import { Courses, courseLabel } from "./courses";
import type { Course } from "./library-store";
import {
  commands,
  hasOpenOverlay,
  SidebarBrand,
  useSidebar,
} from "./navigation";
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
  panel,
  name,
  email,
  syncStatus,
  signOut,
}: {
  panel: AccountPanel & { open: boolean };
  name: string;
  email: string;
  syncStatus: string;
  signOut: () => void;
  incoming?: { draft?: CanvasDraft; id: string };
  owner: string;
  token: string;
}) {
  const settings = () => panel.show(true);
  const { confirmAction, requestText } = useActionDialog();
  const [canvas, setCanvas] = useState(incoming?.draft);
  const { section, id, params } = useRoute();
  const creating = section === "create";
  useEffect(() => {
    if (!creating) setCanvas(undefined);
  }, [creating]);
  useEffect(() => {
    if (!canvas || !creating) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    const origin = location.pathname + location.search;
    function back() {
      const target = location.pathname + location.search;
      if (target === origin) return;
      visit(origin);
      void leaveCreator(() => visit(target, true));
    }
    window.addEventListener("popstate", back, true);
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("popstate", back, true);
    };
  }, [canvas, creating]);
  async function leaveCreator(next = () => select("")) {
    if (
      canvas &&
      !(await confirmAction({
        title: "Leave Canvas materials?",
        warning: "Unsaved Canvas selections and edits will be lost.",
        submit: "Leave",
      }))
    )
      return;
    next();
  }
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
    guide?: Preference;
    presets: Preset[];
    items: SavedGuide[];
    courses: Course[];
  }>();
  const theme =
    snapshot?.theme?.id === "theme" ? snapshot.theme.value : "light";
  const preferred =
    snapshot?.guide?.id === "guide" ? snapshot.guide.value : undefined;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, [theme]);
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
  const activity = new Map<string, { last: number; count: number }>();
  for (const g of items ?? [])
    if (g.trashed === undefined && g.courseId)
      activity.set(g.courseId, {
        last: Math.max(activity.get(g.courseId)?.last ?? 0, recent(g)),
        count: (activity.get(g.courseId)?.count ?? 0) + 1,
      });
  const ranked = [...courses].sort(
    (a, b) =>
      Number(!!a.archived) - Number(!!b.archived) ||
      (activity.get(b.id)?.last ?? 0) - (activity.get(a.id)?.last ?? 0) ||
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
        guide: await preferences.get("guide"),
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

  const [homeTab, setHomeTab] = useState("Recent");
  const [moving, move] = useState<SavedGuide>();
  const [undo, setUndo] = useState<SavedGuide>();
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(undefined), 10000);
    return () => clearTimeout(timer);
  }, [undo]);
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
      } else {
        await applyGuideAction(owner, g.id, action);
        if (action === "Move to trash") setUndo(g);
        if (action === "Restore" || action === "Delete permanently")
          setUndo((current) => (current?.id === g.id ? undefined : current));
      }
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
      if (courseId || (next && !!next.archived !== (tab === "Archived"))) {
        setFilters({
          scope: next ? "courses/" + next.id : "library/",
          values: { ...local, course: "" },
        });
        visit(next ? "/courses/" + encodeURIComponent(next.id) : "/library");
        return;
      }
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
        (tab === "In progress" && !inProgress(g)) ||
        trash !== (g.trashed !== undefined) ||
        (tab === "Favorites" && !g.favorite)
      )
        return false;
      const date = new Date(g.created).toLocaleDateString("sv-SE");
      return (
        (home || !filters.course || filters.course === g.courseId) &&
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
      if (hasOpenOverlay()) return;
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
      if (
        key === "escape" &&
        expanded &&
        window.matchMedia("(max-width: 760px)").matches
      ) {
        toggleSidebar();
        return;
      }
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
  }, [creating, guide, snapshot, filters.course, scope, expanded]);

  function openGuide(guide: SavedGuide) {
    select(guide.id);
    if (guide.trashed === undefined) void handleGuideAction(guide, "Open");
  }
  const globalSearch = (
    <Palette
      open={palette}
      setOpen={showPalette}
      go={(target) => void leaveCreator(() => navigate(target))}
      guides={(items ?? [])
        .filter((g) => g.trashed === undefined)
        .sort((a, b) => recent(b) - recent(a))
        .map((g) => ({
          label: g.title,
          run: () => void leaveCreator(() => openGuide(g)),
        }))}
      courses={ranked.map((c) => ({
        label: courseLabel(c),
        run: () => void leaveCreator(() => chooseCourse(c)),
      }))}
    />
  );
  const themeControl = (
    <label>
      Theme{" "}
      <select
        value={theme}
        onChange={async (e) => {
          const library = openLibrary(owner);
          try {
            await library.preferences.put({
              id: "theme",
              value: e.target.value as typeof theme,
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
      {undo &&
        items?.some((g) => g.id === undo.id && g.trashed !== undefined) && (
          <div className="undo" role="status">
            Moved {undo.title} to Trash{" "}
            <button
              className="link"
              onClick={() => handleGuideAction(undo, "Restore")}
            >
              Undo
            </button>
          </div>
        )}
      {moving && (
        <Dialog.Root open onOpenChange={() => move(undefined)}>
          <Dialog.Portal>
            <Dialog.Overlay className="overlay" />
            <Dialog.Content className="modal" aria-describedby={undefined}>
              <Dialog.Title>Move {moving.title}</Dialog.Title>
              <form
                className="grid"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleGuideAction(moving, {
                    courseId: String(
                      new FormData(e.currentTarget).get("course"),
                    ),
                  });
                  move(undefined);
                }}
              >
                <label>
                  Move guide
                  <select name="course" defaultValue={moving.courseId}>
                    {ranked.map((c) => (
                      <option key={c.id} value={c.id}>
                        {courseLabel(c)}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex gap-2 justify-end">
                  <Dialog.Close asChild>
                    <Button type="button" variant="secondary">
                      Cancel
                    </Button>
                  </Dialog.Close>
                  <Button>Move</Button>
                </div>
              </form>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
      {panel.open && (
        <SettingsDialog
          panel={panel}
          email={email}
          saveDefaults={async (value) => {
            const library = openLibrary(owner);
            try {
              await library.preferences.put({ id: "guide", value });
            } finally {
              library.db.close();
            }
          }}
          sync={syncStatus}
          allowance={generation.allowance}
          appearance={themeControl}
          preferred={preferred}
          presets={snapshot?.presets ?? []}
        />
      )}
      {error && <p role="alert">{error}</p>}
      <Notice {...generation.notice} />
      {generation.ready && (
        <div className="flex gap-3">
          <Button
            onClick={() =>
              void leaveCreator(() => {
                select(generation.ready);
                generation.dismiss();
              })
            }
          >
            Open guide
          </Button>
          <Button variant="secondary" onClick={generation.dismiss}>
            Dismiss
          </Button>
        </div>
      )}
      {generation.error && <p role="alert">{generation.error}</p>}
      {generation.pending && (
        <Button variant="secondary" onClick={generation.cancel}>
          Cancel generation
        </Button>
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
        className={
          "mx-auto p-5 grid gap-4 wrap-anywhere " +
          (creating ? "max-w-[800px]" : "max-w-6xl")
        }
      >
        <div className="workspace-links flex gap-4 flex-wrap items-center">
          <button
            className="link"
            onClick={() => (creating ? leaveCreator() : select(""))}
          >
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
            preferred={preferred}
            presets={snapshot?.presets ?? []}
            canvas={canvas}
            owner={owner}
            generation={generation}
            courses={courses.filter((c) => !c.archived)}
            initial={params.get("course") ?? ""}
            close={(id) => {
              if (id) select(id);
              else void leaveCreator();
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
  const cards = !home && grid;
  const firstGuide =
    (home || (!view && section === "library")) && !items?.length && !query;
  const hasFilters = Object.values(local).some(Boolean);
  const homeCourse = home ? local.course : "";
  const homeGuides = homeCourse
    ? results.filter((g) => g.courseId === homeCourse)
    : results;
  const visible = !home
    ? results
    : homeTab === "Recent"
      ? homeGuides.slice(0, 5)
      : homeGuides.filter((g) =>
          homeTab === "Favorites" ? g.favorite : inProgress(g),
        );
  function guideItem(g: (typeof results)[number], card: boolean) {
    const menu = (action: Action, label: string = action) => ({
      label,
      select: () => void handleGuideAction(g, action),
    });
    const actions = (
      <GuideActions
        title={g.title}
        favorite={g.favorite}
        toggle={trash ? undefined : () => handleGuideAction(g, "Favorite")}
        items={
          trash
            ? [menu("Restore"), menu("Delete permanently")]
            : [
                menu("Pin", g.pinned ? "Unpin" : "Pin"),
                menu("Rename"),
                { label: "Move", select: () => move(g) },
                menu("Duplicate"),
                menu("Move to trash"),
              ]
        }
      />
    );
    const count = new Set(g.versions.at(-1)?.citations.map((c) => c.sourceId))
      .size;
    return (
      <GuideCard
        key={g.id}
        card={card}
        title={g.title}
        open={() => openGuide(g)}
        progress={g.progress}
        actions={actions}
        color={g.color ?? "#7953cd"}
        header={
          <>
            <BookOpen />
            {g.localOnly && "This device only · "}
            {g.pinned && "Pinned · "}
            {g.course} · {g.term}
          </>
        }
        details={
          <>
            {count} cited {count === 1 ? "source" : "sources"} ·{" "}
            {g.opened
              ? "Last opened " + new Date(g.opened).toLocaleDateString()
              : "Unopened"}
            {card && (
              <>
                <br />
                Created {new Date(g.created).toLocaleDateString()}
              </>
            )}
          </>
        }
      />
    );
  }

  return (
    <section
      aria-label="Study guides"
      className="workspace personal wrap-anywhere"
      data-expanded={expanded}
    >
      <nav hidden={!expanded} aria-label="Library sidebar">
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
          {themeControl}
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
            !snapshot ? (
              <GuideSkeleton />
            ) : (
              <Courses
                activity={activity}
                owner={owner}
                courses={ranked}
                choose={chooseCourse}
              />
            )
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
              {home && (
                <ContinueStudying
                  guides={results}
                  render={(g) => guideItem(g, true)}
                  link={
                    <button
                      className="link"
                      onClick={() => navigate("Library")}
                    >
                      View library
                    </button>
                  }
                />
              )}
              {(!home || results.length > 0) && (
                <div className="heading">
                  <h2>{query ? "Search results" : "Study guides"}</h2>
                  {home && (
                    <button
                      className="link"
                      onClick={() => navigate("Library")}
                    >
                      View all
                    </button>
                  )}
                </div>
              )}
              {home && results.length > 0 && (
                <ViewTabs
                  options={guideTabs}
                  value={homeTab}
                  change={setHomeTab}
                >
                  <select
                    className="ml-auto"
                    aria-label="Filter by course"
                    value={homeCourse}
                    onChange={(e) =>
                      filter({ ...local, course: e.target.value })
                    }
                  >
                    <option value="">All courses</option>
                    {ranked
                      .filter((c) => !c.archived)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {courseLabel(c)}
                        </option>
                      ))}
                  </select>
                </ViewTabs>
              )}
              {!activityView && (
                <>
                  <details key={scope} className="filters">
                    <summary>
                      <ListFilter />
                      Filter
                    </summary>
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
                  </details>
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
                {visible.map((g) => guideItem(g, cards))}
              </div>
              {items && !visible.length && (
                <div className="empty">
                  <EmptyFolder />
                  {firstGuide ? (
                    <>
                      {!home && <p>No saved guides yet</p>}
                      <h3>Let’s create your first study guide</h3>
                      <p>Start with PDFs, pasted notes or Canvas materials.</p>
                      <Button onClick={() => navigate("Create study guide")}>
                        {home ? "Create study guide" : "Create a guide"}
                      </Button>
                    </>
                  ) : (
                    <>
                      <p>
                        {hasFilters
                          ? "No matching guides"
                          : trash && !items.some((g) => g.trashed !== undefined)
                            ? "Trash is empty"
                            : !items.length
                              ? "No saved guides yet"
                              : home && results.length
                                ? homeTab === "Favorites"
                                  ? "Star a guide to save it here."
                                  : "Start reading to see progress here."
                                : "No matching guides"}
                      </p>
                      {hasFilters ? (
                        <button className="link" onClick={() => filter(empty)}>
                          Reset filters
                        </button>
                      ) : home && results.length ? (
                        <button
                          className="link"
                          onClick={() => setHomeTab("Recent")}
                        >
                          Show recent guides
                        </button>
                      ) : home ||
                        tab === "Library" ||
                        (course && !course.archived) ||
                        (!items.length && !trash) ? (
                        <button
                          className="link"
                          onClick={() => navigate("Create study guide")}
                        >
                          Create a guide
                        </button>
                      ) : (
                        <button
                          className="link"
                          onClick={() => navigate("Library")}
                        >
                          Browse library
                        </button>
                      )}
                    </>
                  )}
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
