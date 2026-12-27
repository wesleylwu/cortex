import { Button } from "./button";
import { useState } from "react";
import { defaultColor, openLibrary, type Course } from "./library-store";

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
export function Courses({
  owner,
  courses,
  choose,
}: {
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
      edit(undefined);
      fail("");
    } catch {
      fail("Could not save course. Try again.");
    } finally {
      db.close();
    }
  }
  return (
    <aside className="grid gap-3 content-start min-w-0">
      <h2>Courses</h2>
      {courses.map((c) => (
        <div
          key={c.id}
          className="flex gap-2 items-center border-l-4 pl-2"
          style={{ borderColor: c.color }}
        >
          <button className="text-left grow" onClick={() => choose(c)}>
            {courseLabel(c)}
          </button>
          <button
            className="link"
            aria-label={"Edit " + c.name + " · " + c.term}
            onClick={() => edit(c)}
          >
            Edit
          </button>
        </div>
      ))}
      {!editing ? (
        <button
          className="link"
          onClick={() =>
            edit({
              id: crypto.randomUUID(),
              name: "",
              term: "",
              color: defaultColor,
            })
          }
        >
          New course
        </button>
      ) : (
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
          <label>
            Course color{" "}
            <input
              type="color"
              value={editing.color}
              onChange={(e) => edit({ ...editing, color: e.target.value })}
            />
          </label>
          <Button type="submit">Save course</Button>
          {courses.some((c) => c.id === editing.id) && (
            <button
              type="button"
              onClick={() =>
                save({
                  ...courses.find((c) => c.id === editing.id)!,
                  archived: !editing.archived,
                })
              }
            >
              {editing.archived ? "Restore" : "Archive"} course
            </button>
          )}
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
      )}
    </aside>
  );
}
