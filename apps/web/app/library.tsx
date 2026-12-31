import {
  ThemeSelect,
  SettingsDialog,
  type AccountPanel,
} from "./settings-dialog";
import {
  BookOpen,
  Clock,
  House,
  LibraryBig,
  FolderOpen,
  FolderPlus,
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
import { guideTabs, GuideCard, GuideActions } from "./guides";
import { useRoute, visit } from "./routes";
import { Palette } from "./palette";
import { ActionMenu, ViewTabs } from "./controls";
import { EmptyFolder, GuideSkeleton, Notice } from "./status";
import { retentionDays, type Preference } from "./snapshot";
import { Reader } from "./reader";
import { Creator, useGeneration, type CanvasDraft } from "./creator";
import { FolderCard, folderDrop, guideDragType } from "./folder-card";
import type { Folder } from "./library-folders";
import { commands, SidebarBrand, useSidebar } from "./navigation";
import { useEffect, useState, useRef } from "react";
import { liveQuery } from "dexie";
import {
  applyGuideAction,
  deleteFolder,
  saveFolder,
  purgeExpired,
  type Action,
  openLibrary,
  type SavedGuide,
} from "./library-store";

const destinations = [
  ["Home", House],
  ["Library", LibraryBig],
  ["Recent", Clock],
  ["Favorites", Star],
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
  async function leaveCreator(next = backFromCreator) {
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
  const folderId = section === "folders" || section === "courses" ? id : "";
  const [palette, showPalette] = useState(false);
  function select(id: string) {
    visit(id ? "/guides/" + encodeURIComponent(id) : "/library");
  }
  function chooseFolder(folder: Folder) {
    closeOnPhone();
    filter(empty);
    visit("/folders/" + encodeURIComponent(folder.id));
  }
  const [snapshot, setItems] = useState<{
    independentDraftCourse?: string;
    theme?: Preference;
    guide?: Preference;
    items: SavedGuide[];
    folders: Folder[];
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
  const folders = snapshot?.folders ?? [];
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const folder = byId.get(folderId);
  const creationFolderId = params.get("folder") ?? params.get("course");
  const creationFolder = canvas ? undefined : byId.get(creationFolderId ?? "");
  function backFromCreator() {
    if (creationFolder) chooseFolder(creationFolder);
    else select("");
  }
  const items = snapshot?.items;
  const recent = (g: SavedGuide) => g.opened ?? g.created;
  const counts = new Map<string, number>();
  for (const guide of items ?? []) {
    if (guide.trashed === undefined && guide.folderId)
      counts.set(guide.folderId, (counts.get(guide.folderId) ?? 0) + 1);
  }
  const ranked = [...folders].sort((a, b) => a.name.localeCompare(b.name));
  const [error, setError] = useState("");
  const view =
    section === "library"
      ? destinations.find(([label]) => label === params.get("view"))?.[0]
      : undefined;
  const trash = view === "Trash";

  useEffect(() => {
    const library = openLibrary(owner);
    const { db, guides, folders, preferences, local } = library;
    let active = true;
    const purge = () =>
      purgeExpired(library).catch(
        () => active && setError("Could not empty expired trash."),
      );
    purge();
    const timer = setInterval(purge, 60000);
    const subscription = liveQuery(() =>
      db.transaction("r", guides, folders, preferences, local, async () => ({
        independentDraftCourse: await local.get("independentDraftCourse"),
        theme: await preferences.get("theme"),
        guide: await preferences.get("guide"),
        items: await guides.toArray(),
        folders: await folders.toArray(),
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
  const tab =
    section === "home" || section === "account" ? "Home" : (view ?? "Library");
  const libraryRoot = tab === "Library" && !folderId;
  const home = tab === "Home";
  const activityView = home || tab === "Recent";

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
    action: Action | { folderId?: string },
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
  async function editFolder(folder?: Folder) {
    const name = await requestText({
      title: folder ? "Rename folder" : "New folder",
      field: "Folder name",
      initial: folder?.name,
      submit: folder ? "Save" : "Create folder",
    });
    if (!name) return;
    setError("");
    try {
      await saveFolder(owner, name, folder?.id);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Could not save folder.",
      );
    }
  }
  async function removeFolder(folder: Folder) {
    if (
      !(await confirmAction({
        title: "Delete folder?",
        warning: "Guides in " + folder.name + " will move to the Library.",
        submit: "Delete folder",
      }))
    )
      return;
    setError("");
    try {
      await deleteFolder(owner, folder.id);
      if (folderId === folder.id) visit("/library");
    } catch {
      setError("Could not delete folder. Try again.");
    }
  }
  function dropGuide(id: string, folderId: string) {
    const guide = items?.find((item) => item.id === id);
    if (guide && guide.folderId !== folderId && guide.trashed === undefined)
      void handleGuideAction(guide, { folderId });
  }
  const empty = { query: "", from: "", to: "" };
  const scope = section + "/" + (folderId || view || "");
  const [savedFilters, setFilters] = useState({ scope, values: empty });
  const local = savedFilters.scope === scope ? savedFilters.values : empty;
  function filter(values: typeof empty) {
    setFilters({ scope, values });
  }
  const [sort, order] = useState("Newest");
  const [grid, toggleGrid] = useState(false);
  const query = local.query.trim().toLowerCase();
  const results = (items ?? [])
    .filter((g) => {
      if (
        trash !== (g.trashed !== undefined) ||
        (tab === "Favorites" && !g.favorite)
      )
        return false;
      const date = new Date(g.created).toLocaleDateString("sv-SE");
      return (
        (!folderId || query || g.folderId === folderId) &&
        (!libraryRoot || query || !g.folderId) &&
        date >= local.from &&
        (!local.to || date <= local.to) &&
        [
          g.title,
          byId.get(g.folderId ?? "")?.name ?? "",
          ...g.versions.map((v) => v.content),
        ].some((text) => text.toLowerCase().includes(query))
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

  function toggleSidebar() {
    expand((current) => !current);
    requestAnimationFrame(() => sidebar.current?.focus());
  }

  function navigate(destination: (typeof commands)[number]) {
    closeOnPhone();
    switch (destination) {
      case "Create study guide":
        visit(
          "/create" +
            (folder ? "?folder=" + encodeURIComponent(folder.id) : ""),
        );
        break;
      case "Settings":
        settings();
        break;
      default:
        filter(empty);
        visit(
          destination === "Home"
            ? "/home"
            : destination === "Library"
              ? "/library"
              : "/library?view=" + encodeURIComponent(destination),
        );
    }
  }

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
      folders={ranked.map((folder) => ({
        label: folder.name,
        run: () => void leaveCreator(() => chooseFolder(folder)),
      }))}
    />
  );
  const themeControl = (
    <ThemeSelect
      value={theme}
      change={async (next) => {
        const library = openLibrary(owner);
        try {
          await library.preferences.put({
            id: "theme",
            value: next,
          });
        } finally {
          library.db.close();
        }
      }}
    />
  );
  const notices = (
    <>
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
                    folderId:
                      String(
                        new FormData(e.currentTarget).get("folder") ?? "",
                      ) || undefined,
                  });
                  move(undefined);
                }}
              >
                <label>
                  Move guide
                  <select name="folder" defaultValue={moving.folderId ?? ""}>
                    <option value="">Top level of Library</option>
                    {ranked.map((folder) => (
                      <option key={folder.id} value={folder.id}>
                        Folder · {folder.name}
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
            key={creationFolderId}
            preferred={preferred}
            canvas={canvas}
            owner={owner}
            generation={generation}
            folder={creationFolder}
            independentDraftCourse={snapshot?.independentDraftCourse}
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
  const visible = !home
    ? results
    : homeTab === "Recent"
      ? results.slice(0, 5)
      : results.filter((g) => g.favorite);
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
                { label: "Move to…", select: () => move(g) },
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
        drag={
          trash
            ? undefined
            : (event) => {
                event.dataTransfer.setData(guideDragType, g.id);
                event.dataTransfer.effectAllowed = "move";
              }
        }
        open={() => openGuide(g)}
        progress={g.progress}
        actions={actions}
        color={byId.get(g.folderId ?? "")?.color ?? "#7953cd"}
        header={
          <>
            <BookOpen />
            {[
              g.localOnly && "This device only",
              g.pinned && "Pinned",
              byId.get(g.folderId ?? "")?.name,
            ]
              .filter(Boolean)
              .join(" · ") || "Study guide"}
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
          const active = tab === destination && !folderId;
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
        {ranked.length > 0 && (
          <div className="sidebar-folders">
            <hr />
            <h2>Folders</h2>
            {ranked.map((folder) => (
              <button
                key={folder.id}
                aria-current={folderId === folder.id ? "page" : undefined}
                onClick={() => chooseFolder(folder)}
                {...folderDrop((id) => dropGuide(id, folder.id))}
              >
                <FolderOpen />
                {folder.name}
              </button>
            ))}
          </div>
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
          {themeControl}
        </div>
        <div className="mx-auto max-w-[1240px] px-[5%] py-8">
          {notices}
          <small>{syncStatus}</small>
          <h1>
            {folder
              ? folder.name
              : home
                ? name
                  ? "Welcome back, " + name
                  : "Welcome back"
                : tab}
          </h1>
          <p>
            {home
              ? "Pick up where you left off."
              : "Guides created on this device, files and drafts stay here. Other guides and citation excerpts sync to your account."}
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
          {section === "guides" || (folderId && !folder) ? (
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
              {snapshot && libraryRoot && !query && (
                <section aria-label="Folders" className="my-5">
                  <div className="heading">
                    <h2>Folders</h2>
                    <Button variant="secondary" onClick={() => editFolder()}>
                      <FolderPlus />
                      New folder
                    </Button>
                  </div>
                  {ranked.length > 0 && (
                    <div className="cards">
                      {ranked.map((folder) => (
                        <FolderCard
                          key={folder.id}
                          folder={folder}
                          count={counts.get(folder.id) ?? 0}
                          open={() => chooseFolder(folder)}
                          move={(id) => dropGuide(id, folder.id)}
                          rename={() => editFolder(folder)}
                          remove={() => removeFolder(folder)}
                        />
                      ))}
                    </div>
                  )}
                </section>
              )}
              {folder && (
                <div className="flex gap-3 my-4">
                  <Button
                    variant="secondary"
                    onClick={() => navigate("Library")}
                  >
                    Back to Library
                  </Button>
                  <Button onClick={() => navigate("Create study guide")}>
                    <Plus />
                    Create in folder
                  </Button>
                </div>
              )}
              {!home && (
                <label className="flex gap-2 items-center my-4">
                  <Search />
                  <input
                    type="search"
                    aria-label="Search library"
                    placeholder="Search library"
                    className="border rounded-xl p-3"
                    value={local.query}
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
                />
              )}
              {!activityView && (
                <>
                  <details key={scope} className="filters">
                    <summary>
                      <ListFilter />
                      Filter
                    </summary>
                    <div className="library-filters flex flex-wrap items-end gap-3">
                      {(["from", "to"] as const).map((key) => (
                        <label key={key}>
                          Created {key}
                          <input
                            type="date"
                            value={local[key]}
                            onChange={(e) =>
                              filter({ ...local, [key]: e.target.value })
                            }
                          />
                        </label>
                      ))}
                      <button className="link" onClick={() => filter(empty)}>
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
                            : folder
                              ? "This folder is empty"
                              : libraryRoot && items.length
                                ? "No guides filed directly in the Library"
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
