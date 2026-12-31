import type { SavedGuide } from "./library-store";

type CourseLabel = { name: string; term: string };
export type Folder = {
  id: string;
  name: string;
  color: string;
  formerCourse?: CourseLabel;
};
export type CanvasCourse = { origin: string; courseId: string };

export type LegacyCourse = Omit<Folder, "formerCourse"> &
  CourseLabel & {
    canvas?: CanvasCourse;
  };
export type LegacyGuide = SavedGuide & {
  courseId?: string;
  course?: string;
  term?: string;
};

export const folderNameKey = (name: string) => name.trim().toLowerCase();

export function uniqueFolderNames(folders: Folder[]) {
  const courseNames = new Map<string, number>();
  for (const { formerCourse } of folders) {
    if (!formerCourse) continue;
    const key = folderNameKey(formerCourse.name);
    courseNames.set(key, (courseNames.get(key) ?? 0) + 1);
  }
  // Different devices can convert their local course groups before they sync.
  const qualified = folders.map((folder) => {
    const course = folder.formerCourse;
    if (
      course?.term &&
      folder.name === course.name &&
      (courseNames.get(folderNameKey(course.name)) ?? 0) > 1
    ) {
      return { ...folder, name: course.name + " (" + course.term + ")" };
    }
    return folder;
  });
  const reserved = new Set(qualified.map(({ name }) => folderNameKey(name)));
  const taken = new Set<string>();
  return qualified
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
  return {
    folders: uniqueFolderNames(
      courses
        .filter((course) => !isIndependentCourse(course))
        .map(({ id, name, color, term }) => ({
          id,
          name,
          color,
          formerCourse: { name, term },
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

export function clearMissingFolder(
  guide: SavedGuide,
  folders: ReadonlySet<string>,
) {
  return guide.folderId && !folders.has(guide.folderId)
    ? { ...guide, folderId: undefined }
    : guide;
}
