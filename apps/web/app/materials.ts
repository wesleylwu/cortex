import { maxBytes, type Result } from "../../extension/extraction/types";

export type ResourceReview = Pick<Result, "issue" | "passages">;
export type DocumentRef = {
  key: string;
  name: string;
  url?: string;
  fingerprint?: string;
};
export async function fingerprint(data: Uint8Array<ArrayBuffer>) {
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

export async function readFile(
  file: File,
  ref: DocumentRef,
  signal: AbortSignal,
): Promise<{ ref: DocumentRef; result: ResourceReview }> {
  const issue = (issue: string) => ({
    ref,
    result: { issue, passages: [] },
  });
  if (file.size > maxBytes) return issue("File exceeds the 50 MB limit.");
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const hash = await fingerprint(bytes);
    if (ref.fingerprint && ref.fingerprint !== hash)
      return issue("Different file. Reconnect the original or remove it.");
    if (!new TextDecoder().decode(bytes.subarray(0, 1024)).includes("%PDF-"))
      return issue("Expected a readable PDF.");
    const { readPDF } = await import("../../extension/extraction/read");
    const worker = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).href;
    const passages = await readPDF(worker, bytes, false, signal);
    return { ref: { ...ref, fingerprint: hash }, result: { passages } };
  } catch {
    return issue("Unreadable PDF. Check for damage or a password.");
  }
}
