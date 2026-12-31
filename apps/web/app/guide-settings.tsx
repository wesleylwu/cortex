import { BookOpen, ListChecks } from "lucide-react";
import type { Settings } from "../../extension/canvas/panel";

const formats = [
  { label: "Notes", icon: BookOpen },
  { label: "Cheat sheet", icon: ListChecks },
] as const;

export function guideDefaults(previous?: Pick<Settings, "template">): Settings {
  const compact = previous?.template.toLowerCase() === "cheat sheet";
  return {
    template: compact ? "Cheat sheet" : "Notes",
    depth: compact ? "Concise" : "Standard",
    order: "Topic",
    include: compact
      ? ["Key concepts", "Terminology", "Formulas"]
      : ["Key concepts", "Explanations", "Terminology", "Examples", "Formulas"],
    instructions: "",
    supplemental: false,
  };
}

export function GuideFormat({
  value,
  change,
}: {
  value: Settings;
  change: (settings: Settings) => void;
}) {
  return (
    <>
      <h3>Guide format</h3>
      <div className="formats" role="group" aria-label="Guide format">
        {formats.map(({ label, icon: Icon }) => (
          <button
            key={label}
            type="button"
            aria-pressed={value.template === label}
            onClick={() =>
              change({
                ...guideDefaults({ template: label }),
                instructions: value.instructions,
              })
            }
          >
            <Icon aria-hidden />
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
