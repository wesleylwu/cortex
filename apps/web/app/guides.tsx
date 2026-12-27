import { IconAction } from "./controls";
import { Ellipsis, Star } from "lucide-react";
import type { Guide } from "./samples";

export function Progress({ progress }: { progress: number }) {
  return (
    <div className="meter">
      <progress aria-label="Reading progress" value={progress} max={100} />
      {progress}%
    </div>
  );
}

type Props = {
  guide: Guide;
  toggle: () => void;
  open: () => void;
  card?: boolean;
};

export function GuideItem({ guide, toggle, open, card }: Props) {
  const { course, title, sources, opened, progress, favorite } = guide;
  const actions = (
    <div className="actions">
      <IconAction
        label={"Favorite " + title}
        aria-pressed={favorite}
        onClick={toggle}
      >
        <Star />
      </IconAction>
      <IconAction label={"Details for " + title} onClick={open}>
        <Ellipsis />
      </IconAction>
    </div>
  );
  if (card)
    return (
      <article className={course.color}>
        <header>
          <course.Icon />
          {course.code} · {course.name}
          {actions}
        </header>
        <div className="p-5">
          <h3>
            <button onClick={open}>{title}</button>
          </h3>
          <small>
            {sources} sources　·　{opened}
          </small>
          <Progress progress={progress} />
        </div>
      </article>
    );
  return (
    <li className={course.color}>
      <button className="title" onClick={open}>
        <span className="badge">
          <course.Icon />
        </span>
        {title}
      </button>
      <span className="badge">{course.code}</span>
      <small>{opened}</small>
      <Progress progress={progress} />
      {actions}
    </li>
  );
}

export const guideTabs = ["Recent", "In progress", "Favorites"];
export function ContinueStudying<T extends { progress: number }>({
  guides,
  render,
  link,
}: {
  guides: T[];
  render: (guide: T) => React.ReactNode;
  link: React.ReactNode;
}) {
  const active = guides
    .filter((g) => g.progress > 0 && g.progress < 100)
    .slice(0, 3);
  if (!active.length) return null;
  return (
    <>
      <div className="heading">
        <h2>Continue studying</h2>
        {link}
      </div>
      <div className="cards">{active.map(render)}</div>
    </>
  );
}
