import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "../../components/workspace.css";
import { Dashboard } from "../../components/Dashboard";
import { Reader } from "../../components/Reader";
import { samples } from "./samples";
import type { Guide } from "../../components/guide";

function toggle(values: ReadonlySet<string>, key: string) {
  const updated = new Set(values);
  if (!updated.delete(key)) updated.add(key);
  return updated;
}

function Workspace() {
  const [dark, setDark] = useState(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const [sample, setSample] = useState(false);
  const [current, setCurrent] = useState<Guide>();
  const [recent, setRecent] = useState(samples[0]);
  const [favorites, setFavorites] = useState(new Set([samples[1].id]));
  const [progress, setProgress] = useState<Record<string, Set<string>>>({});
  function navigate(guide?: Guide) {
    setCurrent(guide);
    if (guide) setRecent(guide);
    window.history.replaceState(null, "", location.pathname);
    window.scrollTo(0, 0);
  }
  return (
    <div className={dark ? "app dark" : "app"}>
      <div hidden={!!current}>
        <Dashboard
          key={String(sample)}
          guides={sample ? samples : []}
          recent={sample ? recent : undefined}
          dark={dark}
          onTheme={() => setDark(!dark)}
          onOpen={navigate}
          sample={sample}
          onSample={() => setSample(!sample)}
          favorites={favorites}
          onFavorite={(id) => setFavorites((old) => toggle(old, id))}
          understood={(guide) => progress[guide.id]?.size ?? 0}
        />
      </div>
      {current && (
        <Reader
          guide={current}
          sample={sample}
          understood={progress[current.id] ?? new Set()}
          onToggle={(id) =>
            setProgress((old) => ({
              ...old,
              [current.id]: toggle(old[current.id] ?? new Set(), id),
            }))
          }
          onBack={() => navigate()}
        />
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Workspace />);
