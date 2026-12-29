import { expect, test } from "@playwright/test";
import type { Passage } from "../extension/extraction/types";
import {
  initialReviewApproval,
  reviewApproval,
  reviewSelection,
} from "../extension/components/selection-review";

function resource(key: string, passages: Passage[], issue?: string) {
  return {
    source: { key, kind: "file" as const, title: key, href: "" },
    passages,
    issue,
  };
}

test("review preserves page and document numbers after omissions", () => {
  const results = [
    resource("missing", [], "Reconnect required"),
    resource("selected", [
      { location: "Page 1", text: "Excluded from the selection." },
      { location: "Page 2", text: "Short" },
      { location: "Page 3", text: "   " },
      {
        location: "Page 4",
        text: "Included with a warning.",
        warning: "Partial page",
      },
    ]),
  ];
  const excluded = ["selected:0"];
  const gemini = reviewSelection(results, { excluded, forGemini: true });
  expect(gemini.parts.map(({ document, page }) => [document, page])).toEqual([
    [2, 4],
  ]);
  expect(gemini.resources[1].passages.map((passage) => passage.included)).toEqual([
    false, false, false, true,
  ]);
  expect(gemini.canCreate(false)).toBe(false);
  expect(gemini.canCreate(true)).toBe(true);

  const offline = reviewSelection(results, { excluded });
  expect(offline.parts.map(({ page }) => page)).toEqual([2, 4]);
  expect(offline.canCreate(true)).toBe(true);
});

test("review enforces text and page limits regardless of omissions approval", () => {
  const review = (pages: Passage[]) => reviewSelection([resource("lecture", pages)]);
  const page = { location: "Page", text: "x".repeat(2000) };
  expect(review(Array.from({ length: 30 }, () => page)).canCreate(false)).toBe(
    true,
  );
  expect(review(Array.from({ length: 31 }, () => page)).canCreate(true)).toBe(
    false,
  );
  expect(review([{ ...page, text: "x".repeat(60001) }]).canCreate(true)).toBe(false);
  expect(review([{ ...page, text: " " }]).canCreate(true)).toBe(false);
});

test("approval resets distinguish edits, omission changes, and connection changes", () => {
  const omissions = reviewApproval(initialReviewApproval, {
    type: "accept-omissions",
    checked: true,
  });
  const approved = reviewApproval(omissions, {
    type: "approve-sending",
    checked: true,
  });
  expect(reviewApproval(approved, { type: "clear-sending" })).toEqual(omissions);
  expect(reviewApproval(approved, { type: "review-changed" })).toEqual(
    initialReviewApproval,
  );
  expect(
    reviewApproval(approved, { type: "accept-omissions", checked: false }),
  ).toEqual(
    initialReviewApproval,
  );
});
