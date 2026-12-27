import { Dialog } from "radix-ui";
import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { commands } from "./navigation";

type Choice = { label: string; run: () => void };

export function Palette({
  guides,
  courses,
  go,
  open,
  setOpen,
}: {
  guides: Choice[];
  courses: Choice[];
  go: (action: (typeof commands)[number]) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const [query, search] = useState("");
  const [index, select] = useState(0);
  const term = query.trim().toLowerCase();
  const options = [
    ...(term ? guides : guides.slice(0, 5)).map((item) => ({
      ...item,
      kind: term ? "Guide" : "Recent guide",
    })),
    ...courses.map((item) => ({ ...item, kind: "Course" })),
    ...commands.map((label) => ({
      label,
      kind: "Action",
      run: () => go(label),
    })),
  ].filter((item) => item.label.toLowerCase().includes(term));
  const active = options[index] ? index : 0;
  useEffect(() => {
    if (!open) {
      search("");
      select(0);
    } else
      document
        .getElementById("result-" + active)
        ?.scrollIntoView({ block: "nearest" });
  }, [active, open, term]);
  function choose(item: Choice) {
    setOpen(false);
    requestAnimationFrame(item.run);
  }
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button className="workspace-search" aria-label="Search workspace">
          <Search />
          <span>Search workspace</span>
          <kbd>⌘ K</kbd>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="modal palette" aria-describedby={undefined}>
          <div className="flex justify-between items-center">
            <Dialog.Title>Search workspace</Dialog.Title>
          </div>
          <input
            autoFocus
            type="search"
            role="combobox"
            aria-label="Guides, courses and actions"
            aria-expanded="true"
            aria-controls="matches"
            aria-autocomplete="list"
            aria-activedescendant={
              options.length ? "result-" + active : undefined
            }
            placeholder="Find a guide, course or action"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              select(0);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || !options.length) return;
              if (e.key === "Enter") choose(options[active]);
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                select(
                  (active + (e.key === "ArrowUp" ? -1 : 1) + options.length) %
                    options.length,
                );
              }
            }}
          />
          <Dialog.Close
            className="absolute right-5 top-5"
            aria-label="Close search"
          >
            <X />
          </Dialog.Close>
          <div
            role="listbox"
            id="matches"
            aria-label="Results"
            className="overflow-auto"
          >
            {options.map(({ label, kind }, i) => {
              const start = label.toLowerCase().indexOf(term);
              return (
                <div
                  key={i}
                  id={"result-" + i}
                  role="option"
                  aria-selected={i === active}
                  onClick={() => choose(options[i])}
                >
                  <span>
                    {label.slice(0, start)}
                    <mark>{label.slice(start, start + term.length)}</mark>
                    {label.slice(start + term.length)}
                  </span>
                  <small>{kind}</small>
                </div>
              );
            })}
          </div>
          {!options.length && (
            <p role="status">No matches. Try another search.</p>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
