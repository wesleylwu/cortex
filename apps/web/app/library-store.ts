import type { Preference, Preset, Snapshot } from "./snapshot";
import { expiryCutoff } from "./snapshot";
import Dexie from "dexie";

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
type CanvasCourse = { origin: string; courseId: string };
export type SavedGuide = {
  localOnly?: boolean;
  canvas?: CanvasCourse;
  id: string;
  title: string;
  courseId?: string;
  opened?: number;
  readingVersion?: number;
  course: string;
  term: string;
  created: number;
  progress: number;
  favorite?: boolean;
  pinned?: boolean;
  trashed?: number;
  versions: [Version, ...Version[]];
};

export type Course = {
  id: string;
  name: string;
  term: string;
  color: string;
  archived?: boolean;
  canvas?: CanvasCourse;
};
export const defaultColor = "#7664ba";

export function courseColor(index: number) {
  const colors = [
    defaultColor,
    "#198467",
    "#b37215",
    "#427ab8",
    "#b4547a",
    "#35858b",
  ];
  return colors[index % colors.length];
}

async function assignCourse(
  courses: Dexie.Table<Course, string>,
  guide: SavedGuide,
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
        color: courseColor(await courses.count()),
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
    color: courseColor(await courses.count()),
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
      const guides = tx.table<SavedGuide, string>("guides");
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
  const removed = db.table<boolean, string>("removed");
  const preferences = db.table<Preference, string>("preferences");
  const sync = db.table<{ revision: number; library: Snapshot }, string>(
    "sync",
  );
  const settings = db.table<Preset, string>("settings");
  const courses = db.table<Course, string>("courses");
  const guides = db.table<SavedGuide, string>("guides");
  return { db, guides, courses, removed, sync, settings, preferences };
}

// Insert only. A repeated ID must never overwrite the original guide.
export async function saveGuide(owner: string, guide: SavedGuide) {
  const { db, guides, courses, removed } = openLibrary(owner);
  try {
    return await db.transaction("rw", guides, courses, removed, async () => {
      if (await removed.get(guide.id)) throw Error("Guide permanently deleted");
      const existing = await guides.get(guide.id);
      if (existing) return existing.courseId;
      const courseId = await assignCourse(courses, guide);
      await guides.add({ ...guide, courseId });
      return courseId;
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
  | "Duplicate"
  | "Rename"
  | "Move to trash"
  | "Restore"
  | "Delete permanently";

export async function applyGuideAction(
  owner: string,
  id: string,
  action: Exclude<Action, "Rename"> | { courseId: string } | { title: string },
) {
  const { db, guides, courses, removed } = openLibrary(owner);
  try {
    await db.transaction("rw", guides, courses, removed, async () => {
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
          const course = await courses.get(action.courseId);
          if (!course) throw Error("Unknown course");
          await guides.update(id, {
            courseId: course.id,
            course: course.name,
            term: course.term,
          });
        }
        return;
      }
      switch (action) {
        case "Open":
          await guides.update(id, { opened: Date.now() });
          break;
        case "Duplicate":
          await guides.add({
            ...guide,
            id: crypto.randomUUID(),
            title: guide.title + " (copy)",
            opened: undefined,
            created: Date.now(),
          });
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
