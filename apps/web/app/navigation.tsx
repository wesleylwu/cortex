import { useState, useEffect } from "react";
import { PanelLeftClose } from "lucide-react";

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

const phone = () => window.matchMedia("(max-width: 760px)");

export function useSidebar() {
  const [expanded, expand] = useState<boolean>();
  useEffect(() => {
    const media = phone();
    const resize = () => expand(!media.matches);
    resize();
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  function closeOnPhone() {
    if (phone().matches) expand(false);
  }
  return { expanded, expand, closeOnPhone };
}

export function SidebarBrand({
  toggleRef,
  close,
}: {
  toggleRef?: React.Ref<HTMLButtonElement>;
  close: () => void;
}) {
  return (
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
  );
}

export function hasOpenOverlay() {
  return !!document.querySelector(
    'dialog[open], [role="dialog"], [role="menu"]',
  );
}
