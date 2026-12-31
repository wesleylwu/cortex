import type { SavedGuide } from "./library-store";

export type Folder = { id: string; name: string; color: string };
export type CanvasCourse = { origin: string; courseId: string };

export type LegacyCourse = Folder & {
  term: string;
  canvas?: CanvasCourse;
};
export type LegacyGuide = SavedGuide & {
  courseId?: string;
  course?: string;
  term?: string;
};

export const folderNameKey = (name: string) => name.trim().toLowerCase();

export function uniqueFolderNames(folders: Folder[]) {
  const reserved = new Set(folders.map(({ name }) => folderNameKey(name)));
  const taken = new Set<string>();
  return [...folders]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((folder) => {
      const key = folderNameKey(folder.name);
      if (!taken.has(key)) {
        taken.add(key);
        return folder;
      }
      let index = 2;
      let name = folder.name + " (" + index + ")";
      while (reserved.has(folderNameKey(name))) {
        name = folder.name + " (" + ++index + ")";
      }
      reserved.add(folderNameKey(name));
      return { ...folder, name };
    });
}

export function isIndependentCourse(course: LegacyCourse) {
  return (
    !course.canvas &&
    course.name === "Independent study" &&
    course.term === "Personal"
  );
}

export function migrateCourses(courses: LegacyCourse[], guides: LegacyGuide[]) {
  const byId = new Map(courses.map((course) => [course.id, course]));
  const named = courses.filter((course) => !isIndependentCourse(course));
  const counts = new Map<string, number>();
  for (const { name } of named) {
    const key = folderNameKey(name);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return {
    folders: uniqueFolderNames(
      named.map(({ id, name, color, term }) => ({
        id,
        name:
          (counts.get(folderNameKey(name)) ?? 0) > 1 && term
            ? name + " (" + term + ")"
            : name,
        color,
      })),
    ),
    guides: guides.map(
      ({ courseId, course: _course, term: _term, ...guide }) => {
        const group = courseId ? byId.get(courseId) : undefined;
        return {
          ...guide,
          folderId: group && !isIndependentCourse(group) ? group.id : undefined,
        };
      },
    ),
  };
}
