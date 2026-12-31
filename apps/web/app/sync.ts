import { clearMissingFolder } from "./library-folders";
import { openLibrary, purgeExpired } from "./library-store";
import {
  empty,
  equal,
  reconcile,
  upgradeBackup,
  type LibraryBackup,
  type Snapshot,
} from "./snapshot";
type State = { revision: number; library: LibraryBackup };
export function synchronize(
  owner: string,
  token: string,
  status: (message: string) => void,
) {
  const store = openLibrary(owner);
  const {
    db,
    sync,
    guides,
    folders,
    preferences,
    settings,
    removed,
    removedFolders,
  } = store;
  const controller = new AbortController();
  const signal = controller.signal;
  let pending: Promise<void> | undefined;
  async function request(base: State, state?: State): Promise<State> {
    const result = await fetch(
      "/api/library?owner=" + encodeURIComponent(owner),
      {
        headers: {
          Authorization: "Bearer " + token,
          "If-None-Match": String(base.revision),
          "Content-Type": "application/json",
        },
        method: state ? "PUT" : "GET",
        body: JSON.stringify(state),
        signal,
        cache: "no-store",
      },
    );
    if (result.status === 304) return base;
    if (!result.ok) throw Error();
    return result.json();
  }
  async function read() {
    const base = (await sync.get("base")) ?? { revision: 0, library: empty };
    const all = await guides.toArray();
    const local: Snapshot = {
      preferences: await preferences.toArray(),
      guides: all.filter((g) => !g.localOnly),
      folders: await folders.toArray(),
      deletedFolders: await removedFolders.toCollection().primaryKeys(),
      settings: await settings.toArray(),
      deleted: await removed.toCollection().primaryKeys(),
    };
    return { base, local, privateGuides: all.filter((g) => g.localOnly) };
  }
  async function exchange() {
    if (signal.aborted) return;
    try {
      await purgeExpired(store);
      const { base, local } = await db.transaction("r", db.tables, read);
      const remote = await request(base);
      if (remote.revision < base.revision) return;
      const library = reconcile(base.library, local, remote.library);
      const saved = equal(library, remote.library)
        ? remote
        : await request(base, { revision: remote.revision, library });
      // Never overwrite a keystroke or a newer response from another tab.
      await db.transaction("rw", db.tables, async () => {
        const now = await read();
        if (signal.aborted || now.base.revision !== base.revision) return;
        const next = equal(now.local, local)
          ? upgradeBackup(saved.library)
          : reconcile(local, now.local, saved.library);
        const available = new Set(next.folders.map(({ id }) => id));
        for (const table of [guides, folders, preferences, settings] as const) {
          const key = table.name as
            "preferences" | "guides" | "folders" | "settings";
          if (equal(now.local[key], next[key])) continue;
          await table.clear();
          await db.table(key).bulkPut(next[key]);
          if (key === "guides") await guides.bulkPut(now.privateGuides);
        }
        for (const guide of now.privateGuides) {
          const updated = clearMissingFolder(guide, available);
          if (updated !== guide) await guides.put(updated);
        }
        const folderDeletes = next.deletedFolders.filter(
          (id) => !now.local.deletedFolders.includes(id),
        );
        if (folderDeletes.length)
          await removedFolders.bulkPut(
            folderDeletes.map(() => true),
            folderDeletes,
          );
        const added = next.deleted.filter(
          (id) => !now.local.deleted.includes(id),
        );
        if (added.length)
          await removed.bulkPut(
            added.map(() => true),
            added,
          );
        if (saved.revision !== base.revision) await sync.put(saved, "base");
      });
      status("Library synced");
    } catch {
      if (!signal.aborted)
        status(
          "Sync paused · Reading from this device. Retrying automatically.",
        );
    }
  }
  function run() {
    return (pending ??= exchange().finally(() => {
      pending = undefined;
    }));
  }
  async function flush() {
    await pending;
    await run();
    const { base, local, privateGuides } = await db.transaction(
      "r",
      db.tables,
      read,
    );
    return (
      !privateGuides.length &&
      equal(reconcile(base.library, local, base.library), base.library)
    );
  }
  run();
  const timer = setInterval(run, 2500);
  window.addEventListener("online", run);
  return {
    flush,
    stop: () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("online", run);
      db.close();
    },
  };
}
