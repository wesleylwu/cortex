import type { Settings } from "../canvas/panel";
import type { Result } from "../extraction/types";
import type { Section } from "./guide";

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

export function outline(parts: Input[], settings: Settings): Section[] {
  const terms = settings.instructions.toLowerCase().match(/[a-z]{4,}/g) ?? [];
  const size =
    settings.depth === "Concise" ? 1 : settings.depth === "Detailed" ? 5 : 3;
  return parts.map((part, index) => {
    const lines = part.text
      .split(/\n|(?<=[.!?])\s+/)
      .map(normalize)
      .filter(
        (line) =>
          line.length > 0 &&
          (!/^(reading|slides):/.test(part.key) || !/^CORTEX\s+\//i.test(line)),
      );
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
          page: part.page,
          excerpt: chosen[0]?.line ?? part.text,
        },
      ],
      practice: settings.include.includes("Practice questions")
        ? { question: "What can you recall about " + title + "?", answer: text }
        : undefined,
    };
  });
}

export class CitationError extends Error {}

export function verifiedSections(
  data: { sections: DraftSection[] },
  parts: Input[],
  settings: Settings,
) {
  const covered = new Set<number>();
  const sections: Section[] = data.sections.map(
    (s: DraftSection, i: number) => {
      if (!s.evidence.length) throw new CitationError("Missing citations.");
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
            !Number.isInteger(e.passage) ||
            !part ||
            !normalize(e.excerpt) ||
            !normalize(part.text).includes(normalize(e.excerpt))
          )
            throw new CitationError(
              "Citation mismatch. Check the extracted text and retry.",
            );
          covered.add(e.passage);
          return {
            source: part.source,
            location: part.location,
            page: part.page,
            excerpt: e.excerpt,
          };
        }),
      };
    },
  );
  if (covered.size !== parts.length)
    throw new CitationError("Incomplete source coverage.");
  return sections;
}

export function hasOmissions(results: Result[]) {
  return results.some(
    (r) =>
      r.issue ||
      !r.passages.length ||
      r.passages.some((p) => p.warning || !p.text.trim()),
  );
}

export function exceedsLimit(chars: number, count: number) {
  return chars > 60000 || count > 30;
}
