import { browser } from "wxt/browser";
import type { Settings } from "../canvas/panel";
import type { Guide } from "./guide";
import { outline, inputs, verifiedSections } from "./composition";
export { inputs };
type Input = ReturnType<typeof inputs>[number];

export async function createGuide(
  parts: Input[],
  settings: Settings,
  course: string,
  mode: "offline" | "practice" | "pdf",
  signal: AbortSignal,
): Promise<Guide> {
  const id = crypto.randomUUID();
  if (mode === "offline")
    return {
      id,
      course,
      mode: "Offline outline",
      title: parts[0].title + " · " + settings.template,
      sections: outline(parts, settings),
    };
  const payload =
    mode === "pdf"
      ? {
          pages: parts.map(({ document, page, text }) => ({
            document,
            page,
            text,
          })),
          public_or_synthetic: true,
          settings,
          consent: true,
        }
      : { passages: parts.map((p) => p.key), settings, consent: true };
  let response: Response;
  try {
    response = await fetch(`http://127.0.0.1:8000/${mode}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.any([signal, AbortSignal.timeout(75000)]),
      body: JSON.stringify(payload),
      redirect: "error",
    });
  } catch {
    throw Error(
      "Local API unavailable or timed out. Start the Cortex API on port 8000 or use the offline outline.",
    );
  }
  const data = await response.json();
  if (!response.ok)
    throw Error(
      typeof data.detail === "string"
        ? data.detail
        : "Check the guide settings and try again.",
    );
  const sections = verifiedSections(data, parts, settings);
  return { id, course, title: data.title, mode: "Gemini", sections };
}

export async function openGuide(guide: Guide) {
  const key = "guide:" + guide.id;
  await browser.storage.session.set({ [key]: guide });
  await browser.tabs.create({ url: "dashboard.html?guide=" + guide.id });
}
