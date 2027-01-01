import { buildSync } from "esbuild";
import type { SavedGuide } from "./app/library-store";
import { type Page } from "@playwright/test";
import pilots from "./pilot-fixture.json";

export async function installFixture(page: Page) {
  const bundle = buildSync({
    entryPoints: ["app/library-store.ts"],
    bundle: true,
    write: false,
    globalName: "fixtureLibrary",
  });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
}

export async function seed(page: Page, owner = pilots.ada) {
  await installFixture(page);
  await page.evaluate(async (owner) => {
    const { saveGuide } = (
      window as Window &
        typeof globalThis & {
          fixtureLibrary: {
            saveGuide: typeof import("./app/library-store").saveGuide;
          };
        }
    ).fixtureLibrary;
    const blocks = [
      "Understory biodiversity\nSpecies occupy different layers.\n\n- Mosses cover damp ground.\n- Ferns grow in shade.\n\n1. Observe the understory.\n2. Record the species.",
      "Forest layers\n" + "Leaf litter. ".repeat(600),
      "Canopy gaps",
      "Succession\n" + "Growth. ".repeat(600),
    ];
    const guide: SavedGuide = {
      id: "a",
      title: "Forest ecology",
      created: Date.parse("2026-10-01T12:00Z"),
      progress: 42,
      versions: [
        { content: "Original canopy survey", citations: [] },
        {
          content: blocks.join("\n\n"),
          sections: blocks,
          citations: [
            {
              sourceId: "oak",
              revision: "v2",
              fingerprint: "fictional-oak-2026",
              name: "Trees",
              page: 7,
              excerpt: "Saplings tolerate shade.",
            },
            {
              sourceId: "elm",
              name: "Trees",
              revision: "v3",
              fingerprint: "elm-3",
              slide: 4,
              claim: "All saplings tolerate shade.",
              excerpt: "Saplings cannot tolerate shade.",
            },
            {
              sourceId: "oak",
              revision: "v2",
              fingerprint: "fictional-oak-2026",
              name: "Trees",
              page: 7,
              excerpt: "Young trees grow slowly.",
            },
          ],
        },
      ],
    };
    await saveGuide(owner, guide);
    await saveGuide(owner, {
      ...guide,
      id: "b",
      title: "Dynamics",
      created: Date.parse("2026-12-01T12:00Z"),
      versions: [{ content: "Acceleration", citations: [] }],
    });
  }, owner);
  await page.reload();
}

export async function fillGuideTitle(page: Page, title: string) {
  const field = page.getByRole("dialog").getByLabel("Guide title");
  await field.fill(title);
  await field.press("Enter");
}

export async function guideAction(
  page: Page,
  name: string,
  scope = page.locator("article").first(),
) {
  await scope.getByRole("button", { name: /Guide actions/ }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}
