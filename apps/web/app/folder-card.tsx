import { Ellipsis, FolderOpen } from "lucide-react";
import type { DragEvent } from "react";
import { ActionMenu } from "./controls";
import type { Folder } from "./library-folders";

export const guideDragType = "application/x-cortex-guide";

export function folderDrop(move: (id: string) => void) {
  return {
    onDragOver(event: DragEvent<HTMLElement>) {
      if (!event.dataTransfer.types.includes(guideDragType)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    },
    onDragEnter(event: DragEvent<HTMLElement>) {
      if (event.dataTransfer.types.includes(guideDragType))
        event.currentTarget.dataset.dropTarget = "true";
    },
    onDragLeave(event: DragEvent<HTMLElement>) {
      if (
        event.relatedTarget instanceof Node &&
        event.currentTarget.contains(event.relatedTarget)
      )
        return;
      delete event.currentTarget.dataset.dropTarget;
    },
    onDrop(event: DragEvent<HTMLElement>) {
      delete event.currentTarget.dataset.dropTarget;
      const id = event.dataTransfer.getData(guideDragType);
      if (!id) return;
      event.preventDefault();
      move(id);
    },
  };
}

export function FolderCard({
  folder,
  count,
  open,
  move,
  rename,
  remove,
}: {
  folder: Folder;
  count: number;
  open: () => void;
  move: (id: string) => void;
  rename: () => void;
  remove: () => void;
}) {
  return (
    <article className="folder-card saved-guide open-card" {...folderDrop(move)}>
      <button className="card-title min-w-0 text-left" onClick={open}>
        <FolderOpen style={{ color: folder.color }} />
        <strong>{folder.name}</strong>
        <small>
          {count} {count === 1 ? "guide" : "guides"}
        </small>
      </button>
      <FolderActions name={folder.name} rename={rename} remove={remove} />
    </article>
  );
}

export function FolderActions({
  name,
  rename,
  remove,
}: {
  name: string;
  rename: () => void;
  remove: () => void;
}) {
  return (
    <ActionMenu
      items={[
        { label: "Rename folder", select: rename },
        { label: "Delete folder", select: remove },
      ]}
    >
      <button aria-label={"Folder actions for " + name}>
        <Ellipsis />
      </button>
    </ActionMenu>
  );
}
