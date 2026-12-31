import { ActionMenu, IconAction } from "./controls";
import { Ellipsis, Star } from "lucide-react";

export function Progress({ progress }: { progress: number }) {
  return (
    <div className="meter">
      <progress aria-label="Reading progress" value={progress} max={100} />
      {progress}%
    </div>
  );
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
  drag,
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
  drag?: React.DragEventHandler<HTMLElement>;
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
      draggable={!!drag}
      onDragStart={drag}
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

export const guideTabs = ["Recent", "Favorites"];
