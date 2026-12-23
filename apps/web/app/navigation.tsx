import {
  House,
  Library,
  FolderOpen,
  Star,
  Clock,
  Trash2,
  Settings2,
  PanelLeftClose,
  Plus,
  ChevronsUpDown,
} from "lucide-react";
import { courses } from "./samples";
import { Button } from "./button";

const links = {
  Home: House,
  Library,
  Courses: FolderOpen,
  Favorites: Star,
  Recent: Clock,
};
export const commands = [
  "Home",
  "Library",
  "Courses",
  "Favorites",
  "Recent",
  "Trash",
  "Settings",
  "Create study guide",
  "Keyboard shortcuts",
] as const;
export type Destination = (typeof commands)[number] | "Sample account";

export function Navigation({
  active,
  go,
  close,
  toggleRef,
  chooseCourse,
}: {
  active: string;
  toggleRef: React.Ref<HTMLButtonElement>;
  chooseCourse: (code: string) => void;
  go: (name: Destination) => void;
  close: () => void;
}) {
  return (
    <nav aria-label="Workspace">
      <div className="brand">
        <img width="32" height="32" src="/icon.svg" alt="" />
        cortex
        <button
          ref={toggleRef}
          aria-label="Collapse sidebar"
          className="ml-auto"
          onClick={close}
        >
          <PanelLeftClose />
        </button>
      </div>
      <Button onClick={() => go("Create study guide")}>
        <Plus />
        Create study guide
      </Button>
      {(Object.keys(links) as Array<keyof typeof links>).map((name) => {
        const Icon = links[name];
        return (
          <button
            key={name}
            aria-current={active === name ? "page" : undefined}
            onClick={() => go(name)}
          >
            <Icon />
            {name}
          </button>
        );
      })}
      <hr />
      <small>My courses</small>
      {courses.map((c) => (
        <button
          className={c.color}
          key={c.code}
          aria-current={active === c.code ? "page" : undefined}
          onClick={() => chooseCourse(c.code)}
        >
          <i />
          {c.code}
        </button>
      ))}
      <button
        className="mt-auto"
        aria-current={active === "Trash" ? "page" : undefined}
        onClick={() => go("Trash")}
      >
        <Trash2 />
        Trash
      </button>
      <button onClick={() => go("Settings")}>
        <Settings2 />
        Settings
      </button>
      <hr />
      <button onClick={() => go("Sample account")}>
        <span className="avatar">MC</span>Maya Chen
        <ChevronsUpDown className="ml-auto" />
      </button>
    </nav>
  );
}
