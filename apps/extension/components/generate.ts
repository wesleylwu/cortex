import { browser } from "wxt/browser";
import type { Settings } from "../canvas/panel";
import type { Result } from "../extraction/sources";
import type { Guide, Section } from "./guide";

export function inputs(results: Result[]) {
  return results.flatMap(({ source, passages }, documentIndex) =>
    passages.flatMap(({ location, text }, index) =>
      text.trim()
        ? [
            {
              document: documentIndex + 1,
              page: index + 1,
              key: source.key + ":" + index,
              title: source.title,
              location,
              text,
              source: { id: source.key, title: source.title },
            },
          ]
        : [],
    ),
  );
}
type Input = ReturnType<typeof inputs>[number];
interface DraftSection {
  title: string;
  text: string;
  supplement: string;
  question: string;
  answer: string;
  evidence: { passage: number; excerpt: string }[];
}
const normalize = (s: string) => s.replace(/\s+/g, " ").trim();

function outline(parts: Input[], settings: Settings): Section[] {
  const terms = settings.instructions.toLowerCase().match(/[a-z]{4,}/g) ?? [];
  const size =
    settings.depth === "Concise" ? 1 : settings.depth === "Detailed" ? 5 : 3;
  return parts.map((part, index) => {
    const lines = part.text
      .split(/\n|(?<=[.!?])\s+/)
      .map(normalize)
      .filter((line) => line.length > 0 && !/^CORTEX\s+\//i.test(line));
    const heading =
      lines.length > 1 && lines[0].length < 70 && !/[.!?]$/.test(lines[0])
        ? lines.shift()
        : undefined;
    const score = (line: string) =>
      terms.filter((term) => line.toLowerCase().includes(term)).length;
    const chosen = lines
      .map((line, i) => ({ line, i }))
      .sort((a, b) => score(b.line) - score(a.line))
      .slice(0, size)
      .sort((a, b) => a.i - b.i);
    const text = chosen.map((c) => c.line).join(" ");
    const title = heading || part.title + " · " + part.location;
    return {
      id: String(index),
      title,
      text,
      citations: [
        {
          source: part.source,
          location: part.location,
          excerpt: chosen[0]?.line ?? part.text,
        },
      ],
      practice: settings.include.includes("Practice questions")
        ? { question: "What can you recall about " + title + "?", answer: text }
        : undefined,
    };
  });
}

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
  const covered = new Set<number>();
  const sections: Section[] = data.sections.map(
    (s: DraftSection, i: number) => {
      if (!s.evidence.length) throw Error("Missing citations.");
      return {
        id: String(i),
        title: s.title,
        text: s.text,
        supplement: settings.supplemental ? s.supplement : undefined,
        practice:
          s.question && s.answer
            ? { question: s.question, answer: s.answer }
            : undefined,
        citations: s.evidence.map((e) => {
          const part = parts[e.passage];
          if (
            !part ||
            !normalize(e.excerpt) ||
            !normalize(part.text).includes(normalize(e.excerpt))
          )
            throw Error(
              "Citation mismatch. Check the extracted text and retry.",
            );
          covered.add(e.passage);
          return {
            source: part.source,
            location: part.location,
            excerpt: e.excerpt,
          };
        }),
      };
    },
  );
  if (covered.size !== parts.length) throw Error("Incomplete source coverage.");
  return { id, course, title: data.title, mode: "Gemini", sections };
}

export async function openGuide(guide: Guide) {
  const key = "guide:" + guide.id;
  await browser.storage.session.set({ [key]: guide });
  await browser.tabs.create({ url: "dashboard.html?guide=" + guide.id });
}
