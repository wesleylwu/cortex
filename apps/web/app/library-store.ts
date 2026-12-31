import type { LibraryBackup, Preference, Preset } from "./snapshot";
import { expiryCutoff } from "./snapshot";
import Dexie from "dexie";
import {
  folderNameKey,
  isIndependentCourse,
  migrateCourses,
  type CanvasCourse,
  type Folder,
  type LegacyCourse,
  type LegacyGuide,
} from "./library-folders";

type Citation = {
  sourceId: string;
  revision: string;
  fingerprint: string;
  name: string;
  page?: number;
  slide?: number;
  section?: number;
  excerpt: string;
  url?: string;
  claim?: string;
};
export type Assessment = "unmarked" | "review" | "understood";
export type Position = { section: number; fraction: number; percent: number };
export type Version = {
  conflictTitle?: string;
  position?: Position;
  study?: Record<number, Assessment>;
  content: string;
  sections?: string[];
  citations: Citation[];
};
export type SavedGuide = {
  localOnly?: boolean;
  canvas?: CanvasCourse;
  id: string;
  title: string;
  folderId?: string;
  opened?: number;
  readingVersion?: number;
  created: number;
  progress: number;
  favorite?: boolean;
  pinned?: boolean;
  trashed?: number;
  versions: [Version, ...Version[]];
};

function folderColor(index: number) {
  const colors = [
    "#7664ba",
    "#198467",
    "#b37215",
    "#427ab8",
    "#b4547a",
    "#35858b",
  ];
  return colors[index % colors.length];
}

async function assignCourse(
  courses: Dexie.Table<LegacyCourse, string>,
  guide: LegacyGuide & { course: string; term: string },
) {
  if (guide.canvas && !guide.courseId) {
    const { origin, courseId } = guide.canvas;
    const url = new URL(origin);
    if (url.protocol !== "https:" || !courseId.trim())
      throw Error("Invalid Canvas course");
    const existing = await courses
      .where("[canvas.origin+canvas.courseId+term]")
      .equals([url.origin, courseId, guide.term])
      .first();
    return (
      existing?.id ??
      courses.add({
        id: crypto.randomUUID(),
        name: guide.course,
        term: guide.term,
        color: folderColor(await courses.count()),
        canvas: { origin: url.origin, courseId },
      })
    );
  }
  const existing = guide.courseId
    ? await courses.get(guide.courseId)
    : await courses
        .where("[term+name]")
        .equals([guide.term, guide.course])
        .filter((c) => !c.canvas)
        .first();
  if (existing) return existing.id;
  if (guide.courseId) throw Error("Unknown course");
  return courses.add({
    id: crypto.randomUUID(),
    name: guide.course,
    term: guide.term,
    color: folderColor(await courses.count()),
  });
}

const databaseName = (owner: string) => "cortex-" + owner;
export const clearLibrary = (owner: string) =>
  Dexie.delete(databaseName(owner));

export function openLibrary(owner: string) {
  if (!owner) throw Error("Missing account");
  const db = new Dexie(databaseName(owner));
  db.version(1).stores({ guides: "id,trashed" });
  db.version(2)
    .stores({ courses: "id,[term+name],&[canvas.origin+canvas.courseId+term]" })
    .upgrade(async (tx) => {
      const guides = tx.table<
        LegacyGuide & { course: string; term: string },
        string
      >("guides");
      for (const guide of await guides.toArray()) {
        await guides.update(guide.id, {
          courseId: await assignCourse(tx.table("courses"), guide),
        });
      }
    });
  db.version(3).stores({
    removed: "",
    sync: "",
    preferences: "id",
    settings: "id",
  });
  // Earlier creators stored the section title as the claim for offline
  // outlines. Protect unsynced drafts of those guides on first upgrade.
  db.version(4)
    .stores({})
    .upgrade(async (tx) => {
      const base = await tx.table("sync").get("base");
      const synced = new Set(base?.library.guides.map((g: SavedGuide) => g.id));
      await tx
        .table<SavedGuide, string>("guides")
        .toCollection()
        .modify((g) => {
          if (
            !synced.has(g.id) &&
            g.versions.some((v) =>
              v.citations.some(
                (c) =>
                  c.claim &&
                  v.sections?.[c.section ?? 0]?.startsWith(c.claim + "\n"),
              ),
            )
          )
            g.localOnly = true;
        });
    });
  db.version(5)
    .stores({
      guides: "id,trashed,folderId",
      folders: "id",
      removedFolders: "",
    })
    .upgrade(async (tx) => {
      const courses = await tx.table<LegacyCourse, string>("courses").toArray();
      const guides = tx.table<LegacyGuide, string>("guides");
      const migrated = migrateCourses(courses, await guides.toArray());
      await guides.bulkPut(migrated.guides);
      await tx.table("folders").bulkPut(migrated.folders);

      const independent = courses.find(isIndependentCourse);
      if (independent) {
        try {
          const root = JSON.stringify(["creation", owner, null]);
          const previous = localStorage.getItem(
            JSON.stringify(["creation", owner, independent.id]),
          );
          if (previous && localStorage.getItem(root) === null)
            localStorage.setItem(root, previous);
        } catch {
          // The legacy draft remains available in storage if a copy fails.
        }
      }
    });
  db.version(6).stores({ courses: null });
  const folders = db.table<Folder, string>("folders");
  const removedFolders = db.table<boolean, string>("removedFolders");
  const removed = db.table<boolean, string>("removed");
  const preferences = db.table<Preference, string>("preferences");
  const sync = db.table<{ revision: number; library: LibraryBackup }, string>(
    "sync",
  );
  const settings = db.table<Preset, string>("settings");
  const guides = db.table<SavedGuide, string>("guides");
  return {
    db,
    guides,
    folders,
    removedFolders,
    removed,
    sync,
    settings,
    preferences,
  };
}

// Insert only. A repeated ID must never overwrite the original guide.
export async function saveGuide(owner: string, guide: SavedGuide) {
  const { db, guides, folders, removed } = openLibrary(owner);
  try {
    return await db.transaction("rw", guides, folders, removed, async () => {
      if (await removed.get(guide.id)) throw Error("Guide permanently deleted");
      if (await guides.get(guide.id)) return;
      const folderId =
        guide.folderId && (await folders.get(guide.folderId))
          ? guide.folderId
          : undefined;
      await guides.add({ ...guide, folderId });
    });
  } finally {
    db.close();
  }
}

// A PUT may have committed without its response reaching this device.
export function purgeExpired({
  db,
  guides,
  removed,
}: ReturnType<typeof openLibrary>) {
  return db.transaction("rw", guides, removed, async () => {
    const expired = await guides
      .where("trashed")
      .belowOrEqual(expiryCutoff())
      .toArray();
    if (!expired.length) return;
    const synced = expired.filter((g) => !g.localOnly).map((g) => g.id);
    if (synced.length)
      await removed.bulkPut(
        synced.map(() => true),
        synced,
      );
    await guides.bulkDelete(expired.map((g) => g.id));
  });
}

export type Action =
  | "Open"
  | "Favorite"
  | "Pin"
  | "Rename"
  | "Move to trash"
  | "Restore"
  | "Delete permanently";

export async function applyGuideAction(
  owner: string,
  id: string,
  action: Exclude<Action, "Rename"> | { folderId?: string } | { title: string },
) {
  const { db, guides, folders, removed } = openLibrary(owner);
  try {
    await db.transaction("rw", guides, folders, removed, async () => {
      const guide = await guides.get(id);
      if (!guide) return;
      if (guide.trashed !== undefined) {
        if (
          guide.trashed <= expiryCutoff() ||
          action === "Delete permanently"
        ) {
          if (!guide.localOnly) await removed.put(true, id);
          await guides.delete(id);
        } else if (action === "Restore")
          await guides.update(id, { trashed: undefined });
        return;
      }
      if (typeof action === "object") {
        if ("title" in action) await guides.update(id, { title: action.title });
        else {
          if (action.folderId && !(await folders.get(action.folderId)))
            throw Error("This folder is no longer available.");
          await guides.update(id, { folderId: action.folderId });
        }
        return;
      }
      switch (action) {
        case "Open":
          await guides.update(id, { opened: Date.now() });
          break;
        case "Favorite":
          await guides.update(id, { favorite: !guide.favorite });
          break;
        case "Pin":
          await guides.update(id, { pinned: !guide.pinned });
          break;
        case "Move to trash":
          await guides.update(id, { trashed: Date.now() });
          break;
      }
    });
  } finally {
    db.close();
  }
}

export async function saveFolder(owner: string, name: string, id?: string) {
  const { db, folders } = openLibrary(owner);
  try {
    await db.transaction("rw", folders, async () => {
      const label = name.trim();
      if (!label) throw Error("Enter a folder name.");
      const existing = await folders.toArray();
      if (
        existing.some(
          (folder) =>
            folder.id !== id &&
            folderNameKey(folder.name) === folderNameKey(label),
        )
      )
        throw Error("A folder with that name already exists.");
      if (id) {
        if (!(await folders.update(id, { name: label })))
          throw Error("This folder is no longer available.");
      } else {
        await folders.add({
          id: crypto.randomUUID(),
          name: label,
          color: folderColor(existing.length),
        });
      }
    });
  } finally {
    db.close();
  }
}

export async function deleteFolder(owner: string, id: string) {
  const { db, folders, guides, removedFolders } = openLibrary(owner);
  try {
    await db.transaction("rw", folders, guides, removedFolders, async () => {
      await guides.where("folderId").equals(id).modify({ folderId: undefined });
      await removedFolders.put(true, id);
      await folders.delete(id);
    });
  } finally {
    db.close();
  }
}
