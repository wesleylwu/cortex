import { ActionMenu, IconAction } from "./controls";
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

export function inProgress(g: { progress: number }) {
  return g.progress > 0 && g.progress < 100;
}

export function GuideActions({
  title,
  favorite,
  toggle,
  items,
}: {
  title: string;
  favorite?: boolean;
  toggle?: () => void;
  items: React.ComponentProps<typeof ActionMenu>["items"];
}) {
  return (
    <div className="actions">
      {toggle && (
        <IconAction
          label={"Favorite " + title}
          aria-pressed={!!favorite}
          onClick={toggle}
        >
          <Star />
        </IconAction>
      )}
      <ActionMenu items={items}>
        <button aria-label={"Guide actions for " + title}>
          <Ellipsis />
        </button>
      </ActionMenu>
    </div>
  );
}

export function GuideCard({
  title,
  open,
  progress,
  header,
  details,
  actions,
  tone,
  color,
  card = true,
}: {
  title: string;
  open: () => void;
  progress: number;
  header: React.ReactNode;
  details: React.ReactNode;
  actions: React.ReactNode;
  tone?: string;
  color?: string;
  card?: boolean;
}) {
  return (
    <article
      className={tone ?? "saved-guide min-w-0"}
      style={color ? ({ "--bar": color } as React.CSSProperties) : undefined}
    >
      <header>
        {header}
        {card && actions}
      </header>
      <div className="guide-body p-5">
        <h3>
          <button className="text-left" onClick={open}>
            {title}
          </button>
        </h3>
        <small>{details}</small>
        <Progress progress={progress} />
        {!card && actions}
      </div>
    </article>
  );
}

export function GuideItem({ guide, toggle, open, card }: Props) {
  const { course, title, sources, opened, progress, favorite } = guide;
  const actions = (
    <GuideActions
      title={title}
      favorite={favorite}
      toggle={toggle}
      items={[
        { label: "View details", select: open },
        {
          label: favorite ? "Remove from favorites" : "Add to favorites",
          select: toggle,
        },
      ]}
    />
  );
  if (card)
    return (
      <GuideCard
        title={title}
        open={open}
        progress={progress}
        tone={course.color}
        actions={actions}
        header={
          <>
            <course.Icon />
            {course.code} · {course.name}
          </>
        }
        details={
          <>
            {sources} sources · {opened}
          </>
        }
      />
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
  const active = guides.filter(inProgress).slice(0, 3);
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
