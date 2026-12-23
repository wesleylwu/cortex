import { discover, type Destination } from "./discovery";
import type { Material } from "./panel";
import type { Resource } from "./modules";

export function linkedMaterials(
  course: string,
  skip: (key: string) => void,
  changed: () => void,
) {
  const panel = document.createElement("div");
  panel.id = "cortex-links";
  const rows = new Map<string, { row: HTMLElement; abort: AbortController }>();
  const materials = new Map<string, Material>();
  const choices = new Map<string, boolean>();
  const queue: Array<() => Promise<void>> = [];
  let running = 0;
  function pump() {
    while (running < 3 && queue.length) {
      running++;
      queue.shift()!().finally(() => {
        running--;
        pump();
      });
    }
  }
  function render(
    row: HTMLElement,
    item: Resource,
    links: Destination[],
    reason: string,
    content?: { fileId?: string; text?: string; images?: number },
  ) {
    row.replaceChildren();
    const title = document.createElement("strong");
    title.textContent = item.title;
    row.append(title);
    for (const link of links) {
      const label = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.dataset.linkKey = link.key;
      box.checked = choices.get(link.key) ?? true;
      box.onchange = () => include(link.key, box.checked);
      label.append(box, "Include " + link.label);
      row.append(label);
    }
    if (reason) row.append(reason);
    row.hidden = !links.length && !reason;
    materials.set(item.key, {
      href: item.url,
      id: item.key,
      title: item.title,
      checking: false,
      fileId: content?.fileId,
      text: content?.text,
      images: content?.images,
      issue: reason || undefined,
      children: links.map(({ key, label }) => ({
        key,
        label,
        included: choices.get(key) ?? true,
      })),
    });
    changed();
  }
  function include(key: string, included: boolean) {
    choices.set(key, included);
    for (const item of materials.values())
      for (const child of item.children)
        if (child.key === key) child.included = included;
    for (const box of panel.querySelectorAll<HTMLInputElement>("input"))
      if (box.dataset.linkKey === key) box.checked = included;
    changed();
  }
  function remove(id: string) {
    const entry = rows.get(id);
    entry?.abort.abort();
    entry?.row.remove();
    rows.delete(id);
    materials.delete(id);
  }
  function sync(resources: Resource[]) {
    const wanted = new Set(resources.map((item) => item.key));
    for (const key of materials.keys()) if (!wanted.has(key)) remove(key);
    if (!wanted.size) choices.clear();
    for (const item of resources) {
      if (materials.has(item.key)) continue;
      const checking = !new URL(item.url).pathname.includes("/files/");
      materials.set(item.key, {
        href: item.url,
        id: item.key,
        title: item.title,
        fileId: new URL(item.url).pathname.match(/\/files\/(\d+)/)?.[1],
        checking,
        children: [],
      });
      if (!checking) continue;
      const row = document.createElement("div");
      row.textContent = "Checking links in " + item.title + "…";
      panel.append(row);
      const abort = new AbortController();
      rows.set(item.key, { row, abort });
      queue.push(async () => {
        if (abort.signal.aborted) return;
        try {
          const results = await discover(
            item.url,
            course,
            AbortSignal.any([abort.signal, AbortSignal.timeout(10000)]),
          );
          if (abort.signal.aborted) return;
          if (results === null) skip(item.key);
          else render(row, item, results.links, "", results);
        } catch {
          if (!abort.signal.aborted)
            render(row, item, [], "Could not check embedded materials.");
        }
      });
    }
    pump();
  }
  return {
    panel,
    sync,
    include,
    remove,
    items: () => Array.from(materials.values()),
  };
}
