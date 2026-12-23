import type { Material } from "../canvas/panel";

export interface Source {
  localFile?: File;
  key: string;
  title: string;
  href: string;
  kind: "page" | "file" | "slides" | "document";
  text?: string;
  images?: number;
  issue?: string;
}
export interface Passage {
  location: string;
  text: string;
  warning?: string;
}
export interface Result {
  source: Source;
  passages: Passage[];
  issue?: string;
}

export function sources(course: string, items: Material[]) {
  const all = new Map<string, Source>();
  const base = "https://elearn.ucr.edu/courses/" + course + "/";
  function file(id: string, title: string) {
    const key = "file/" + id;
    if (/^\d+$/.test(id) && !all.has(key))
      all.set(key, { key, title, kind: "file", href: base + "files/" + id });
  }
  for (const item of items) {
    if (item.fileId) {
      file(item.fileId, item.title);
      continue;
    }
    const url = new URL(item.href);
    const href = url.origin + url.pathname;
    all.set(item.id, {
      key: item.id,
      title: item.title,
      href,
      kind: "page",
      text: item.text,
      images: item.images,
      issue: item.issue,
    });
  }
  for (const item of items) {
    for (const child of item.children) {
      if (!child.included || all.has(child.key)) continue;
      const [type, id] = child.key.split("/");
      const title = item.title + " · " + child.label;
      if (type === "file") {
        file(id, title);
        continue;
      }
      if (!/^(presentation|document)\/(e\/)?[\w-]+$/.test(child.key)) continue;
      const published = child.key.includes("/e/");
      const href =
        "https://docs.google.com/" +
        type +
        "/d/" +
        child.key.slice(type.length + 1) +
        (published ? "/pub" : "/edit");
      all.set(child.key, {
        key: child.key,
        kind: type === "presentation" ? "slides" : "document",
        title,
        href,
        issue: published
          ? "Published embed has no standard PDF export. Select a Canvas PDF copy if available."
          : undefined,
      });
    }
  }
  return [...all.values()];
}

export const canvasHosts = ["https://*.instructureusercontent.com/*"];
export const googleHosts = [
  "https://docs.google.com/*",
  "https://*.googleusercontent.com/*",
];
export function originsFor(list: Source[]) {
  list = list.filter((s) => !s.localFile && !s.issue);
  return [
    ...(list.some((s) => s.kind === "file") ? canvasHosts : []),
    ...(list.some(
      (s) => !s.issue && (s.kind === "slides" || s.kind === "document"),
    )
      ? googleHosts
      : []),
  ];
}

const maxBytes = 50 * 1024 * 1024;
async function download(url: string, signal: AbortSignal) {
  const response = await fetch(url, {
    credentials: "include",
    referrerPolicy: "no-referrer",
    signal,
  });
  if (!response.ok || !response.body) throw Error("Unavailable");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) throw new RangeError();
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

export async function extract(
  source: Source,
  signal: AbortSignal,
): Promise<Result> {
  const fail = (issue: string) => ({ source, passages: [], issue });
  if (source.issue) return fail(source.issue);
  if (source.kind === "page") {
    if (source.text === undefined)
      return fail(
        "Missing file or page information. Retry the selection in Canvas.",
      );
    if (!source.text)
      return fail("No page text. Check any embedded materials separately.");
    return {
      source,
      passages: [
        {
          location: "Canvas page",
          text: source.text,
          warning: source.images
            ? "Visual content omitted. Review the original page."
            : undefined,
        },
      ],
    };
  }
  const url =
    source.kind === "file"
      ? source.href + "/download"
      : source.href.replace(
          /\/edit$/,
          source.kind === "slides" ? "/export/pdf" : "/export?format=pdf",
        );
  let bytes: Uint8Array;
  try {
    if (source.localFile && source.localFile.size > maxBytes)
      throw new RangeError();
    bytes = source.localFile
      ? new Uint8Array(await source.localFile.arrayBuffer())
      : await download(
          url,
          AbortSignal.any([signal, AbortSignal.timeout(45000)]),
        );
  } catch (error) {
    if (error instanceof RangeError)
      return fail("File exceeds the 50 MB local limit.");
    return fail(
      "Download unavailable. Check sign-in, site permissions and file access.",
    );
  }
  if (!new TextDecoder().decode(bytes.subarray(0, 1024)).includes("%PDF-"))
    return fail("Expected a PDF. Check file type, sign-in or export access.");
  try {
    const { readPDF } = await import("./pdf");
    const passages = await readPDF(bytes, source.kind === "slides", signal);
    if (!passages.some((p) => p.text))
      return { ...fail("No readable text. Scans may need OCR."), passages };
    return { source, passages };
  } catch {
    return fail(
      "Unable to read PDF. Check for password protection or a damaged file.",
    );
  }
}
