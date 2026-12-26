import type { Preference, Preset, Snapshot } from "./snapshot";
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
        color: defaultColor,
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
    color: defaultColor,
  });
}

export function openLibrary(owner: string) {
  if (!owner) throw Error("Missing account");
  const db = new Dexie("cortex-" + owner);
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
  db.version(3).stores({ sync: "", preferences: "id", settings: "id" });
  const preferences = db.table<Preference, string>("preferences");
  const sync = db.table<{ revision: number; library: Snapshot }, string>(
    "sync",
  );
  const settings = db.table<Preset, string>("settings");
  const courses = db.table<Course, string>("courses");
  const guides = db.table<SavedGuide, string>("guides");
  return { db, guides, courses, sync, settings, preferences };
}

// Insert only. A repeated ID must never overwrite the original guide.
export async function saveGuide(owner: string, guide: SavedGuide) {
  const { db, guides, courses } = openLibrary(owner);
  try {
    return await db.transaction("rw", guides, courses, async () => {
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

export const retentionDays = 30;
const expiryCutoff = () => Date.now() - retentionDays * 86400000;
export function purgeExpired(guides: ReturnType<typeof openLibrary>["guides"]) {
  return guides.where("trashed").belowOrEqual(expiryCutoff()).delete();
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
  const { db, guides, courses } = openLibrary(owner);
  try {
    await db.transaction("rw", guides, courses, async () => {
      const guide = await guides.get(id);
      if (!guide) return;
      if (guide.trashed !== undefined) {
        if (guide.trashed <= expiryCutoff() || action === "Delete permanently")
          await guides.delete(id);
        else if (action === "Restore")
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
