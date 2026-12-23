export const channel = "cortex-selection";
export interface Child {
  key: string;
  label: string;
  included: boolean;
}
export interface Material {
  href: string;
  fileId?: string;
  text?: string;
  images?: number;
  id: string;
  title: string;
  checking: boolean;
  issue?: string;
  children: Child[];
}
export interface SelectionState {
  course: string;
  active: boolean;
  items: Material[];
}
export type Command =
  | { type: "remove" | "retry"; id: string }
  | { type: "clear" }
  | { type: "include"; key: string; included: boolean };
export const options = [
  "Key concepts",
  "Explanations",
  "Practice questions",
  "Terminology",
  "Examples",
  "Formulas",
];
export const templates = [
  "Comprehensive",
  "Exam Prep",
  "Cheat Sheet",
  "Beginner Friendly",
  "Custom",
];
export type Settings = {
  template: string;
  depth: string;
  order: string;
  include: string[];
  instructions: string;
  supplemental: boolean;
};
export function defaults(template = templates[0]): Settings {
  const compact = template === "Cheat Sheet";
  return {
    template,
    depth: compact
      ? "Concise"
      : ["Beginner Friendly", "Exam Prep"].includes(template)
        ? "Detailed"
        : "Standard",
    order: "Topic",
    include: compact
      ? ["Key concepts", "Terminology", "Formulas"]
      : [...options],
    instructions: "",
    supplemental: false,
  };
}
