export interface Resource {
  key: string;
  title: string;
  url: string;
  anchor: HTMLAnchorElement;
}
export interface ModuleGroup {
  heading: HTMLElement;
  name: string;
  items: Resource[];
}

const groupSelector =
  '.context_module, [id^="context_module_"][data-module-id], [data-testid="module-container"], [data-testid="module-card"]';
const itemSelector =
  'a.ig-title, a.item_link, a[data-testid="module-item-title"], a[href*="/modules/items/"], a[href*="/files/"], a[href*="/pages/"], a[href*="/external_urls/"], a[href*="/external_tools/"]';

export function readModules(root: HTMLElement, course: string): ModuleGroup[] {
  const groups = new Map<HTMLElement, ModuleGroup>();
  const seen = new Set<Element>();
  for (const anchor of root.querySelectorAll<HTMLAnchorElement>(itemSelector)) {
    if (
      !anchor.getAttribute("href") ||
      anchor.closest(
        '[aria-disabled="true"], .locked, .unpublished, .ig-header, .context_module_template, #context_module_blank, .mastery-paths-conditional-message',
      )
    )
      continue;
    const url = URL.parse(anchor.href);
    if (
      !url ||
      url.origin !== location.origin ||
      !url.pathname.startsWith("/courses/" + course + "/") ||
      !/^(modules\/items\/\d+|pages\/[^/]+|files\/\d+(?:\/[^/]*)?)\/?$/.test(
        url.pathname.slice(("/courses/" + course + "/").length),
      ) ||
      anchor.target.toLowerCase() === "_blank" ||
      anchor.closest(
        '.external_tool, .external_url, [data-new-tab="true"], [data-item-type="ExternalTool"]',
      )
    )
      continue;
    const row =
      anchor.closest(
        '.context_module_item, .ig-row, [data-testid="module-item"], li, [role="listitem"]',
      ) ?? anchor;
    if (
      seen.has(row) ||
      row.matches(
        ".assignment, .quiz, .discussion_topic, .context_module_sub_header",
      )
    )
      continue;
    const title =
      anchor.innerText.trim() || anchor.textContent?.trim() || anchor.title;
    if (!title) continue;
    const group = anchor.closest<HTMLElement>(groupSelector);
    const heading =
      group?.querySelector<HTMLElement>(
        '.ig-header .name, .ig-header, [data-testid="module-header"], h2, h3',
      ) ??
      Array.from(
        root.querySelectorAll<HTMLElement>(
          'h2,h3,[data-testid="module-header"]',
        ),
      )
        .filter(
          (h) =>
            h.compareDocumentPosition(anchor) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        )
        .pop();
    if (!heading || heading.contains(anchor)) continue;
    const identity = anchor.dataset.apiEndpoint || url.href;
    const target = new URL(identity, location.origin);
    target.hash = "";
    target.searchParams.delete("module_item_id");
    const key = course + "|" + target.href;
    if (!groups.has(heading))
      groups.set(heading, {
        heading,
        name: heading.textContent?.trim() || "Module",
        items: [],
      });
    groups.get(heading)!.items.push({ key, title, url: url.href, anchor });
    seen.add(row);
  }
  return [...groups.values()];
}
