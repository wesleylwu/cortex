import type { SavedGuide } from "./library-store";
import {
  migrateCourses,
  uniqueFolderNames,
  type Folder,
  type LegacyCourse,
  type LegacyGuide,
} from "./library-folders";
import type { Settings } from "../../extension/canvas/panel";
export const retentionDays = 30;
export const expiryCutoff = () => Date.now() - retentionDays * 86400000;
export type Preset = { id: string; value: Omit<Settings, "instructions"> };
export type Preference =
  | { id: "guide"; value: Preset["value"] }
  | { id: "theme"; value: "light" | "dark" | "system" };
export type Snapshot = {
  preferences: Preference[];
  guides: SavedGuide[];
  folders: Folder[];
  deletedFolders: string[];
  deleted: string[];
  settings: Preset[];
};
export type LibraryBackup =
  | Snapshot
  | (Omit<Snapshot, "folders" | "deletedFolders" | "guides"> & {
      courses: LegacyCourse[];
      guides: LegacyGuide[];
    });

export function upgradeBackup(backup: LibraryBackup): Snapshot {
  if ("folders" in backup) return backup;
  const { courses, guides, ...rest } = backup;
  return { ...rest, ...migrateCourses(courses, guides), deletedFolders: [] };
}

export const empty: Snapshot = {
  preferences: [],
  guides: [],
  folders: [],
  deletedFolders: [],
  deleted: [],
  settings: [],
};

// Postgres jsonb may reorder keys. Ignore key order and absent optional values.
export function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (
    !a ||
    !b ||
    typeof a !== "object" ||
    typeof b !== "object" ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) =>
    equal(Reflect.get(a, k), Reflect.get(b, k)),
  );
}
function fields<T extends object>(base: T | undefined, local: T, remote: T) {
  const result = { ...remote };
  for (const key of new Set([
    ...Object.keys(local),
    ...Object.keys(base ?? {}),
  ]) as Set<keyof T>) {
    if (!equal(local[key], base?.[key])) result[key] = local[key];
  }
  return result;
}
function combine(
  base: SavedGuide | undefined,
  local: SavedGuide,
  remote: SavedGuide,
) {
  const guide = fields(base, local, remote);
  if (remote.trashed !== base?.trashed) guide.trashed = remote.trashed;
  guide.opened = Math.max(local.opened ?? 0, remote.opened ?? 0) || undefined;
  const versions = structuredClone(remote.versions);
  const rename =
    base?.title !== local.title &&
    base?.title !== remote.title &&
    local.title !== remote.title;
  if (rename) guide.title = remote.title;
  local.versions.forEach((v, i) => {
    const before = base?.versions[i],
      other = remote.versions[i];
    if (!other) {
      versions.push(v);
      return;
    }
    const conflict =
      !equal(v.content, before?.content) &&
      !equal(other.content, before?.content) &&
      v.content !== other.content;
    if (!conflict) {
      const merged = fields(before, v, other);
      if (v.study || other.study)
        merged.study = fields(before?.study, v.study ?? {}, other.study ?? {});
      versions[i] = merged;
    }
    if (conflict || (rename && i === local.versions.length - 1)) {
      const copy = { ...v, conflictTitle: local.title };
      if (!versions.some((existing) => equal(existing, copy)))
        versions.push(copy);
    }
  });
  guide.versions = versions;
  return guide;
}
function records<T extends { id: string }>(
  base: T[],
  local: T[],
  remote: T[],
  merge: (b: T | undefined, l: T, r: T) => T,
) {
  const originals = new Map(base.map((r) => [r.id, r]));
  const rows = new Map(remote.map((r) => [r.id, r]));
  for (const row of local) {
    const other = rows.get(row.id);
    rows.set(row.id, other ? merge(originals.get(row.id), row, other) : row);
  }
  return [...rows.values()];
}
export function reconcile(
  original: LibraryBackup,
  local: Snapshot,
  backup: LibraryBackup,
): Snapshot {
  const base = upgradeBackup(original);
  const remote = upgradeBackup(backup);
  const deleted = new Set([...remote.deleted, ...local.deleted]);
  const present = new Set(local.guides.map((g) => g.id));
  for (const g of base.guides) if (!present.has(g.id)) deleted.add(g.id);
  const guides = records(
    base.guides,
    local.guides,
    remote.guides,
    combine,
  ).filter((g) => !deleted.has(g.id));
  const deletedFolders = new Set([
    ...remote.deletedFolders,
    ...local.deletedFolders,
  ]);
  const folders = uniqueFolderNames(
    records(base.folders, local.folders, remote.folders, fields).filter(
      (folder) => !deletedFolders.has(folder.id),
    ),
  );
  const available = new Set(folders.map(({ id }) => id));
  return {
    preferences: records(
      base.preferences,
      local.preferences,
      remote.preferences,
      fields,
    ),
    guides: guides.map((guide) =>
      guide.folderId && !available.has(guide.folderId)
        ? { ...guide, folderId: undefined }
        : guide,
    ),
    folders,
    deletedFolders: [...deletedFolders],
    deleted: [...deleted],
    settings: records(base.settings, local.settings, remote.settings, fields),
  };
}
