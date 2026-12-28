import { Dialog } from "radix-ui";
import { Ellipsis, FolderOpen } from "lucide-react";
import { ActionMenu } from "./controls";
import { EmptyFolder } from "./status";
import { Button } from "./button";
import { useState } from "react";
import { courseColor, openLibrary, type Course } from "./library-store";

export function courseLabel(c: Course) {
  return (
    c.name +
    " · " +
    c.term +
    (c.canvas
      ? " · " + new URL(c.canvas.origin).host + " #" + c.canvas.courseId
      : "") +
    (c.archived ? " (archived)" : "")
  );
}
export function CourseCard({
  label,
  count,
  activity,
  choose,
  actions,
  color,
  tone,
}: {
  label: string;
  count: number;
  activity?: string;
  choose: () => void;
  actions?: React.ReactNode;
  color?: string;
  tone?: string;
}) {
  return (
    <article
      className={"course-card " + (tone ?? "saved-guide")}
      style={color ? ({ "--bar": color } as React.CSSProperties) : undefined}
    >
      <header>
        <FolderOpen />
        {count} {count === 1 ? "guide" : "guides"}
        {actions}
      </header>
      <button className="grid text-left gap-2 p-4 w-full" onClick={choose}>
        <span className="text-[17px] font-semibold">{label}</span>
        <small>
          {activity ? "Last active " + activity : "No activity yet"}
        </small>
      </button>
    </article>
  );
}

export function Courses({
  inline = false,
  activity,
  owner,
  courses,
  choose,
}: {
  inline?: boolean;
  activity?: Map<string, { last: number; count: number }>;
  owner: string;
  courses: Course[];
  choose: (course: Course) => void;
}) {
  const [editing, edit] = useState<Course>();
  const [error, fail] = useState("");
  async function save(course: Course) {
    const { db, courses } = openLibrary(owner);
    try {
      await courses.put(course);
      if (inline) choose(course);
      edit(undefined);
      fail("");
    } catch {
      fail("Could not save course. Try again.");
    } finally {
      db.close();
    }
  }
  function actions(c: Course) {
    return (
      <ActionMenu
        items={[
          { label: "Edit", select: () => edit(c) },
          {
            label: c.archived ? "Restore course" : "Archive course",
            select: () => void save({ ...c, archived: !c.archived }),
          },
        ]}
      >
        <button
          className="ml-auto"
          aria-label={"Course actions for " + courseLabel(c)}
        >
          <Ellipsis />
        </button>
      </ActionMenu>
    );
  }
  const add = (
    <Button
      variant={activity ? "default" : "secondary"}
      onClick={() =>
        edit({
          id: crypto.randomUUID(),
          name: "",
          term: "",
          color: courseColor(courses.length),
        })
      }
    >
      New course
    </Button>
  );
  return (
    <>
      {inline ? (
        add
      ) : activity ? (
        <div className="mt-6 grid gap-6">
          {!courses.length ? (
            <div className="empty">
              <EmptyFolder />
              <h3>Organize your study guides</h3>
              <p>Add a course and its academic term to get started.</p>
              {add}
            </div>
          ) : (
            <>
              <div>{add}</div>
              <div className="cards">
                {courses.map((c) => {
                  const stats = activity.get(c.id);
                  return (
                    <CourseCard
                      key={c.id}
                      label={courseLabel(c)}
                      color={c.color}
                      count={stats?.count ?? 0}
                      activity={
                        stats && new Date(stats.last).toLocaleDateString()
                      }
                      choose={() => choose(c)}
                      actions={actions(c)}
                    />
                  );
                })}
              </div>
            </>
          )}
        </div>
      ) : (
        <aside className="grid gap-2">
          <h2>Courses</h2>
          {courses
            .filter((c) => !c.archived)
            .map((c) => (
              <div key={c.id} className="flex items-center">
                <button className="grow text-left" onClick={() => choose(c)}>
                  <span
                    className="size-3 shrink-0 rounded-full"
                    style={{ background: c.color }}
                  />
                  {courseLabel(c)}
                </button>
                {actions(c)}
              </div>
            ))}
          {add}
        </aside>
      )}
      {error && !editing && <p role="alert">{error}</p>}
      {editing && (
        <Dialog.Root
          open
          onOpenChange={() => {
            edit(undefined);
            fail("");
          }}
        >
          <Dialog.Portal>
            <Dialog.Overlay className="overlay" />
            <Dialog.Content className="modal" aria-describedby={undefined}>
              <Dialog.Title>
                {courses.some((c) => c.id === editing.id)
                  ? "Edit course"
                  : "New course"}
              </Dialog.Title>
              <form
                className="grid gap-2 min-w-0"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!editing.name.trim() || !editing.term.trim())
                    return fail("Enter a name and academic term.");
                  void save({
                    ...editing,
                    name: editing.name.trim(),
                    term: editing.term.trim(),
                  });
                }}
              >
                <label>
                  Course name
                  <input
                    required
                    className="border rounded p-2 w-full"
                    value={editing.name}
                    onChange={(e) => edit({ ...editing, name: e.target.value })}
                  />
                </label>
                <label>
                  Academic term
                  <input
                    required
                    className="border rounded p-2 w-full"
                    readOnly={!!editing.canvas}
                    value={editing.term}
                    onChange={(e) => edit({ ...editing, term: e.target.value })}
                  />
                </label>
                <Button type="submit">Save course</Button>
                <button
                  type="button"
                  onClick={() => {
                    edit(undefined);
                    fail("");
                  }}
                >
                  Cancel
                </button>
                {error && <p role="alert">{error}</p>}
              </form>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </>
  );
}
