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
];
export function Navigation({
  active,
  go,
  close,
}: {
  active: string;
  go: (name: string) => void;
  close: () => void;
}) {
  return (
    <nav aria-label="Workspace">
      <div className="brand">
        <img width="32" height="32" src="/icon.svg" alt="" />
        cortex
        <button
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
      {Object.entries(links).map(([name, Icon]) => (
        <button
          key={name}
          aria-current={active === name ? "page" : undefined}
          onClick={() => go(name)}
        >
          <Icon />
          {name}
        </button>
      ))}
      <hr />
      <small>My courses</small>
      {courses.map((c) => (
        <button
          className={c.color}
          key={c.code}
          aria-current={active === c.code ? "page" : undefined}
          onClick={() => go(c.code)}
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
