import type { Settings } from "../canvas/panel";
import type { Result } from "../extraction/types";

export type SelectedPassage = {
  document: number;
  page: number;
  key: string;
  title: string;
  location: string;
  text: string;
  source: { id: string; title: string };
};

export function reviewSelection(
  results: Result[],
  {
    excluded = [],
    forGemini = false,
  }: {
    excluded?: string[];
    forGemini?: boolean;
  } = {},
) {
  const exclusions = new Set(excluded);
  const parts: SelectedPassage[] = [];
  const resources = results.map(({ source, passages, issue }, documentIndex) => {
    const reviewed = passages.map((passage, index) => {
      const key = source.key + ":" + index;
      const length = passage.text.trim().length;
      const readable = length > 0;
      const tooShort = forGemini && length < 8;
      const included = readable && !tooShort && !exclusions.has(key);
      if (included)
        parts.push({
          document: documentIndex + 1,
          page: index + 1,
          key,
          title: source.title,
          location: passage.location,
          text: passage.text,
          source: { id: source.key, title: source.title },
        });
      return { ...passage, key, readable, tooShort, included };
    });
    const hasWarnings =
      !!issue ||
      !reviewed.length ||
      reviewed.some((p) => p.warning || !p.readable);
    return { source, issue, passages: reviewed, hasWarnings };
  });
  const gaps = resources.some(
    (resource) =>
      resource.hasWarnings || resource.passages.some((p) => !p.included),
  );
  const chars = parts.reduce((total, part) => total + part.text.length, 0);
  const oversized = chars > 60000 || parts.length > 30;
  return {
    resources,
    parts,
    chars,
    gaps,
    oversized,
    canCreate: (omissionsAccepted: boolean) =>
      chars > 0 && !oversized && (!gaps || omissionsAccepted),
  };
}

export function generationRequest(
  parts: SelectedPassage[],
  settings: Settings,
) {
  return JSON.stringify(
    {
      settings,
      pages: parts.map(({ document, page, text }) => ({ document, page, text })),
      consent: true,
      public_or_synthetic: true,
    },
    null,
    2,
  );
}

export const initialReviewApproval = {
  omissionsAccepted: false,
  sendingApproved: false,
};

export function reviewApproval(
  state: typeof initialReviewApproval,
  event:
    | { type: "review-changed" | "clear-sending" }
    | { type: "accept-omissions" | "approve-sending"; checked: boolean },
) {
  switch (event.type) {
    case "review-changed":
      return initialReviewApproval;
    case "clear-sending":
      return { ...state, sendingApproved: false };
    case "accept-omissions":
      return { omissionsAccepted: event.checked, sendingApproved: false };
    case "approve-sending":
      return { ...state, sendingApproved: event.checked };
  }
}
