import Dexie from "dexie";

type Citation = {
  sourceId: string;
  revision: string;
  name: string;
  page?: number;
  excerpt: string;
  url?: string;
  claim?: string;
};
export type Version = { content: string; citations: Citation[] };
export type SavedGuide = {
  id: string;
  title: string;
  course: string;
  term: string;
  created: number;
  progress: number;
  favorite?: boolean;
  pinned?: boolean;
  trashed?: number;
  versions: [Version, ...Version[]];
};

export function openLibrary(owner: string) {
  if (!owner) throw Error("Missing account");
  const db = new Dexie("cortex-" + owner);
  db.version(1).stores({ guides: "id,trashed" });
  const guides = db.table<SavedGuide, string>("guides");
  return { db, guides };
}

export const retention = 30 * 86400000;
export type Action =
  | "Favorite"
  | "Pin"
  | "Duplicate"
  | "Rename"
  | "Move to trash"
  | "Restore"
  | "Delete permanently";

export async function change(
  owner: string,
  id: string,
  action: Action,
  title?: string,
) {
  const { db, guides } = openLibrary(owner);
  try {
    await db.transaction("rw", guides, async () => {
      const guide = await guides.get(id);
      if (!guide) return;
      if (guide.trashed !== undefined) {
        if (
          Date.now() - guide.trashed >= retention ||
          action === "Delete permanently"
        )
          await guides.delete(id);
        else if (action === "Restore")
          await guides.update(id, { trashed: undefined });
        return;
      }
      switch (action) {
        case "Duplicate":
          await guides.add({
            ...guide,
            id: crypto.randomUUID(),
            title: guide.title + " (copy)",
            created: Date.now(),
          });
          break;
        case "Rename":
          if (title) await guides.update(id, { title });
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
