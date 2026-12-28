"use client";
import { SettingsDialog } from "./settings-dialog";
import type { Preset } from "./snapshot";
import { Creator } from "./creator";
import { ActionDialogs } from "./action-dialog";
import { CourseCard } from "./courses";
import { Palette } from "./palette";
import { ViewTabs } from "./controls";
import { EmptyFolder, OfflineNotice } from "./status";
import {
  Navigation,
  useSidebar,
  commands,
  type Destination,
} from "./navigation";
import { PanelLeftOpen } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ListFilter, Search } from "lucide-react";
import { Dialog } from "radix-ui";
import { courses, samples, type Guide } from "./samples";
import {
  ContinueStudying,
  inProgress,
  guideTabs as tabs,
  GuideItem,
} from "./guides";

export default function Home() {
  const [guides, setGuides] = useState(samples);
  const [palette, showPalette] = useState(false);
  const [query, setQuery] = useState("");
  const [course, setCourse] = useState("");
  const [tab, setTab] = useState("Recent");
  const [filters, setFilters] = useState(false);
  const [destination, setDestination] = useState<Destination>("Home");
  const [section, setSection] = useState<Destination>("Home");
  const [preview, setPreview] = useState<Guide>();
  const { expanded, expand, closeOnPhone } = useSidebar();
  const collapsed = expanded === false;
  const toggleRef = useRef<HTMLButtonElement>(null);
  function toggleSidebar() {
    expand((v) => !v);
    requestAnimationFrame(() => toggleRef.current?.focus());
  }
  const [modal, setModal] = useState("");
  const [preferred, setPreferred] = useState<Preset["value"]>();
  const [theme, setTheme] = useState("light");
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const search = useRef<HTMLInputElement>(null);
  const home = section === "Home";
  const term = query.trim().toLowerCase();
  const results = guides.filter(
    (g) =>
      (!course || g.course.code === course) &&
      (tab !== "In progress" || inProgress(g)) &&
      (tab !== "Favorites" || g.favorite) &&
      [g.title, g.course.code, g.course.name, g.excerpt].some((value) =>
        value.toLowerCase().includes(term),
      ),
  );
  const visible =
    home && !term && !course && tab === "Recent"
      ? results.slice(0, 5)
      : results;
  function reset() {
    setQuery("");
    setCourse("");
    setTab("Recent");
    setFilters(false);
  }
  function chooseCourse(code: string) {
    go("Library");
    setCourse(code);
  }
  function go(name: Destination) {
    closeOnPhone();
    if (
      [
        "Settings",
        "Sample account",
        "Create study guide",
        "Keyboard shortcuts",
      ].includes(name)
    ) {
      setModal(name);
      return;
    }
    reset();
    setDestination(name);
    if (tabs.includes(name)) {
      setTab(name);
      setSection("Library");
    } else setSection(name);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (document.querySelector('[role="menu"]')) return;
      if (palette || modal || preview || e.isComposing || e.altKey) return;
      const k = e.key.toLowerCase();
      if (e.metaKey || e.ctrlKey) {
        if (k === "k") {
          e.preventDefault();
          closeOnPhone();
          showPalette(true);
        }
        if (k === "/") {
          e.preventDefault();
          setModal("Keyboard shortcuts");
        }
        return;
      }
      if (k === "escape") {
        setQuery("");
        search.current?.blur();
        setFilters(false);
        closeOnPhone();
        return;
      }
      if (
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable ||
          e.target.closest("input,textarea,select"))
      )
        return;
      if (e.repeat) return;
      if (k === "[") toggleSidebar();
      if (k === "n") setModal("Create study guide");
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [modal, preview, palette]);
  function item(guide: Guide, card = false) {
    return (
      <GuideItem
        key={guide.title}
        card={card}
        guide={guide}
        open={() => setPreview(guide)}
        toggle={() =>
          setGuides(
            guides.map((g) =>
              g === guide ? { ...g, favorite: !g.favorite } : g,
            ),
          )
        }
      />
    );
  }
  const library = (label: string) => (
    <button
      className="link"
      onClick={() => {
        go("Library");
      }}
    >
      {label}
      <ArrowRight />
    </button>
  );
  return (
    <div className="workspace" data-expanded={expanded === true}>
      {!collapsed && (
        <Navigation
          active={section === "Library" && course ? course : destination}
          toggleRef={toggleRef}
          chooseCourse={chooseCourse}
          go={go}
          close={toggleSidebar}
        />
      )}
      <div className="flex-1 min-w-0">
        <div className="toolbar">
          {collapsed && (
            <button
              aria-label="Open sidebar"
              ref={toggleRef}
              onClick={toggleSidebar}
            >
              <PanelLeftOpen />
            </button>
          )}
          <Palette
            open={palette}
            setOpen={showPalette}
            go={go}
            guides={guides.map((g) => ({
              label: g.title,
              run: () => setPreview(g),
            }))}
            courses={courses.map((c) => ({
              label: c.code + " · " + c.name,
              run: () => chooseCourse(c.code),
            }))}
          />
          <label>
            <Search />
            <input
              ref={search}
              type="search"
              aria-label="Search guides and courses"
              placeholder="Search guides and courses"
              value={query}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const command = commands.find(
                    (c) => c.toLowerCase() === term,
                  );
                  if (command) {
                    setQuery("");
                    go(command);
                    search.current?.blur();
                  }
                }
              }}
              onChange={(e) => {
                if (["Trash", "Courses"].includes(section)) go("Library");
                setQuery(e.target.value);
              }}
            />
          </label>
          <small>
            Sample workspace ·{" "}
            <a className="underline" href="/account">
              Sign in
            </a>
          </small>
        </div>
        <main>
          <OfflineNotice />
          {term && (
            <div className="flex gap-4 flex-wrap">
              {commands
                .filter((c) => c.toLowerCase().startsWith(term))
                .map((c) => (
                  <button
                    key={c}
                    className="link"
                    onClick={() => {
                      setQuery("");
                      go(c);
                    }}
                  >
                    {c}
                  </button>
                ))}
            </div>
          )}
          {section === "Courses" ? (
            <>
              <h1>Courses</h1>
              <div className="cards mt-8">
                {courses.map((c) => {
                  const members = guides.filter(
                    (g) => g.course.code === c.code,
                  );
                  return (
                    <CourseCard
                      key={c.code}
                      label={c.code + " · " + c.name + " · Fall 2026"}
                      tone={c.color}
                      count={members.length}
                      activity={members[0]?.opened}
                      choose={() => chooseCourse(c.code)}
                    />
                  );
                })}
              </div>
            </>
          ) : section === "Trash" ? (
            <>
              <h1>Trash</h1>
              <div className="empty">
                <EmptyFolder />
                <p>Trash is empty.</p>
              </div>
            </>
          ) : (
            <>
              {home && !term && (
                <>
                  <h1>Good morning, Maya</h1>
                  <p>Pick up where you left off.</p>
                  <ContinueStudying
                    guides={guides}
                    render={(g) => item(g, true)}
                    link={library("View library")}
                  />
                </>
              )}
              <div className="heading">
                <h2>
                  {term ? "Search results" : home ? "Study guides" : section}
                </h2>
                {home && !term && library("View all")}
              </div>
              <ViewTabs
                options={tabs}
                value={tab}
                change={(t) => {
                  setTab(t);
                  setDestination(section);
                }}
              >
                <button
                  className="ml-auto"
                  aria-expanded={filters}
                  onClick={() => setFilters(!filters)}
                >
                  <ListFilter />
                  {course || "Filter"}
                </button>
              </ViewTabs>
              {filters && (
                <select
                  aria-label="Filter by course"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                >
                  <option value="">All courses</option>
                  {courses.map((c) => (
                    <option key={c.code}>{c.code}</option>
                  ))}
                </select>
              )}
              <span role="status" className="sr-only">
                {visible.length} guides
              </span>
              {visible.length ? (
                <ul className="rows">{visible.map((g) => item(g))}</ul>
              ) : (
                <div className="empty">
                  <EmptyFolder />
                  <h3>No matching guides</h3>
                  <button className="link" onClick={() => go(section)}>
                    Reset filters
                  </button>
                </div>
              )}
            </>
          )}
        </main>
      </div>
      {modal === "Settings" && (
        <SettingsDialog
          panel={{
            sample: true,
            show: () => setModal(""),
            alert: null,
            form: (
              <p>
                Maya Chen is a fictional student. Sign in to personalize your
                account.
              </p>
            ),
          }}
          email="Sample workspace"
          sync="Sample guides and preferences reset on reload. Nothing syncs to your account."
          allowance="Sign in to check AI usage."
          preferred={preferred}
          saveDefaults={setPreferred}
          presets={[]}
          appearance={
            <label className="flex items-center gap-4">
              Theme
              <select value={theme} onChange={(e) => setTheme(e.target.value)}>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="system">System</option>
              </select>
            </label>
          }
        />
      )}
      <Dialog.Root
        open={!!modal && modal !== "Settings"}
        onOpenChange={() => setModal("")}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content
            className={
              modal === "Create study guide" ? "modal creator-preview" : "modal"
            }
            aria-describedby={undefined}
          >
            <Dialog.Title>{modal}</Dialog.Title>
            {modal === "Create study guide" && (
              <ActionDialogs>
                <Creator
                  preferred={preferred}
                  presets={[]}
                  courses={[]}
                  owner=""
                  initial=""
                  close={() => setModal("")}
                />
              </ActionDialogs>
            )}
            {modal === "Sample account" && (
              <p>
                Maya Chen is a fictional student. Changes to sample guides reset
                on reload.
              </p>
            )}
            {modal === "Keyboard shortcuts" && (
              <div>
                <p>⌘ / Ctrl + K — Search guides and commands</p>
                <p>⌘ / Ctrl + / — Keyboard shortcuts</p>
                <p>[ — Toggle sidebar</p>
                <p>N — Create study guide</p>
                <p>Esc — Dismiss</p>
              </div>
            )}
            <Dialog.Close className="link">Close</Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <Dialog.Root open={!!preview} onOpenChange={() => setPreview(undefined)}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content className="modal">
            <Dialog.Title>{preview?.title}</Dialog.Title>
            <Dialog.Description>{preview?.excerpt}</Dialog.Description>
            <Dialog.Close>Close</Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
