import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { Passage } from "./sources";

GlobalWorkerOptions.workerSrc = workerUrl;

export async function readPDF(
  data: Uint8Array,
  slides: boolean,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  const task = getDocument({ data, useWasm: false, disableFontFace: true });
  const abort = () => void task.destroy();
  signal.addEventListener("abort", abort, { once: true });
  const passages: Passage[] = [];
  try {
    const pdf = await task.promise;
    for (let i = 1; i <= pdf.numPages; i++) {
      signal.throwIfAborted();
      const location = (slides ? "Slide " : "Page ") + i;
      try {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const text = content.items
          .map((item) =>
            "str" in item ? item.str + (item.hasEOL ? "\n" : "") : "",
          )
          .join("")
          .trim();
        passages.push({
          location,
          text,
          warning: text
            ? undefined
            : "No selectable text. Check the original for images or scans.",
        });
        page.cleanup();
      } catch {
        signal.throwIfAborted();
        passages.push({
          location,
          text: "",
          warning: "Could not read this page.",
        });
      }
    }
    return passages;
  } finally {
    signal.removeEventListener("abort", abort);
    if (!signal.aborted) await task.destroy();
  }
}
