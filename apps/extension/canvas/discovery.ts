export interface Destination {
  href: string;
  key: string;
  label: string;
}

export function pageMaterials(
  html: string,
  base: string,
  course: string,
  fullPage = false,
) {
  // Template content stays inert. Never load frames or execute page scripts.
  const template = document.createElement("template");
  template.innerHTML = html;
  const root = fullPage
    ? template.content.querySelector(".show-content,.user_content")
    : template.content;
  if (!root) throw new Error("Missing Canvas page body");
  root
    .querySelectorAll(
      "script,style,noscript,form,nav,template,[hidden],[aria-hidden=true]",
    )
    .forEach((el) => el.remove());
  const found = new Map<string, Destination>();
  for (const element of root.querySelectorAll(
    "iframe[src],embed[src],object[data],a[href]",
  )) {
    if (element.matches('a[target="_blank"],a.btn') || element.closest("form"))
      continue;
    const raw =
      element.getAttribute("src") ??
      element.getAttribute("data") ??
      element.getAttribute("href");
    if (!raw) continue;
    const url = URL.parse(raw, base);
    if (!url) continue;
    if (url.origin === location.origin) {
      const file = url.pathname.match(
        /^\/courses\/(\d+)\/files\/(\d+)(?:\/|$)/,
      );
      if (file?.[1] === course) {
        const key = "file/" + file[2];
        found.set(key, {
          key,
          href: url.href,
          label: element.textContent?.trim() || "Canvas file",
        });
      }
    } else if (
      !element.matches("a") &&
      url.origin === "https://docs.google.com"
    ) {
      const match = url.pathname.match(
        /^\/(presentation|document)\/(?:u\/\d+\/)?d\/(e\/)?([\w-]+)/,
      );
      if (match) {
        const key = match[1] + "/" + (match[2] ?? "") + match[3];
        found.set(key, {
          key,
          href: url.href,
          label: match[1] === "presentation" ? "Google Slides" : "Google Docs",
        });
      }
    }
  }
  const images = root.querySelectorAll("img,svg,canvas,video").length;
  root.querySelectorAll("iframe,object,embed").forEach((el) => el.remove());
  root
    .querySelectorAll("br,p,div,h1,h2,h3,h4,h5,h6,li,tr,blockquote,pre")
    .forEach((el) => el.after("\n"));
  root.querySelectorAll("th,td").forEach((el) => el.after("  "));
  const text = (root.textContent ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
  return { links: [...found.values()], text, images };
}

interface ModuleItem {
  id: number;
  type: string;
  page_url?: string;
  content_id?: number;
  new_tab?: boolean;
}
export async function discover(
  href: string,
  course: string,
  signal: AbortSignal,
) {
  const url = new URL(href);
  const prefix = "/courses/" + course + "/";
  const api = "/api/v1" + prefix;
  if (url.origin !== location.origin || !url.pathname.startsWith(prefix))
    throw new Error("Outside course");
  const get = async (path: string, json: boolean) => {
    const response = await fetch(path, {
      signal,
      mode: "same-origin",
      credentials: "same-origin",
      redirect: json ? "error" : "follow",
      headers: { Accept: json ? "application/json" : "text/html" },
    });
    if (!response.ok) throw new Error("Canvas could not open this item");
    return response;
  };
  const json = async (path: string) =>
    JSON.parse(
      (await (await get(api + path, true)).text()).replace(/^while\(1\);/, ""),
    );
  const path = url.pathname.slice(prefix.length);
  const id = path.match(/^modules\/items\/(\d+)\/?$/)?.[1];
  let page = path.match(/^pages\/([^/]+)\/?$/)?.[1];
  if (id) {
    const data = await json(
      "module_item_sequence?asset_type=ModuleItem&asset_id=" + id,
    );
    const item: ModuleItem | undefined = data.items?.find(
      (n: { current?: ModuleItem }) => String(n.current?.id) === id,
    )?.current;
    if (!item) throw new Error("Missing module item");
    if (item.new_tab || !["File", "Page"].includes(item.type)) return null;
    if (item.type === "File") {
      return {
        links: [],
        fileId: item.content_id ? String(item.content_id) : undefined,
      };
    }
    page = item.page_url;
  }
  if (page) {
    const body = (
      await json("pages/" + encodeURIComponent(decodeURIComponent(page))).catch(
        () => null,
      )
    )?.body;
    if (typeof body === "string") return pageMaterials(body, href, course);
  }
  const response = await get(href, false);
  if (!response.headers.get("content-type")?.includes("text/html"))
    throw new Error("Expected Canvas page");
  return pageMaterials(await response.text(), response.url, course, true);
}
