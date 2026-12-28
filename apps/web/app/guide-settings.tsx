import type { Preset } from "./snapshot";
import {
  BookOpen,
  GraduationCap,
  ListChecks,
  Sprout,
  SlidersHorizontal,
} from "lucide-react";
import { ViewTabs } from "./controls";
import {
  defaults,
  templates,
  options,
  type Settings,
} from "../../extension/canvas/panel";

export function guideDefaults(preferred?: Preset["value"]): Settings {
  return { ...defaults(), ...preferred };
}

// Keep instructions and processing approval scoped to one guide.
export function reusableSettings({
  template,
  depth,
  order,
  include,
  supplemental,
}: Settings): Preset["value"] {
  return { template, depth, order, include, supplemental };
}

export function SavedPresets({
  presets,
  apply,
}: {
  presets: Preset[];
  apply: (value: Preset["value"]) => void;
}) {
  return (
    <label>
      Saved presets
      <select
        value=""
        onChange={(event) => {
          const selected = presets.find((p) => p.id === event.target.value);
          if (selected) apply(selected.value);
        }}
      >
        <option value="">
          {presets.length ? "Apply saved settings" : "No saved presets"}
        </option>
        {presets.map((p) => (
          <option key={p.id}>{p.id}</option>
        ))}
      </select>
    </label>
  );
}

export function GuideSettings({
  preferences = false,
  reset = defaults(),
  preview = false,
  value,
  change,
}: {
  preferences?: boolean;
  reset?: Settings;
  preview?: boolean;
  value: Settings;
  change: (s: Settings) => void;
}) {
  return (
    <div className="grid gap-3">
      <h3>Guide format</h3>
      <div className="formats">
        {templates.map((name, index) => {
          const Icon = [
            BookOpen,
            GraduationCap,
            ListChecks,
            Sprout,
            SlidersHorizontal,
          ][index];
          return (
            <button
              key={name}
              aria-pressed={value.template === name}
              onClick={() =>
                change({ ...defaults(name), instructions: value.instructions })
              }
            >
              <Icon aria-hidden />
              {name}
            </button>
          );
        })}
      </div>
      <h3>Depth</h3>
      <ViewTabs
        options={["Concise", "Standard", "Detailed"]}
        value={value.depth}
        change={(depth) => change({ ...value, depth })}
      >
        {null}
      </ViewTabs>
      <h3>Organization</h3>
      <ViewTabs
        options={["Topic", "Course order"]}
        value={value.order}
        change={(order) => change({ ...value, order })}
      >
        {null}
      </ViewTabs>
      <details>
        <summary>Advanced settings</summary>
        <h3 className="my-3">Included sections</h3>
        <div className="flex flex-wrap gap-3">
          {options.map((o) => (
            <label key={o}>
              <input
                type="checkbox"
                checked={value.include.includes(o)}
                onChange={(e) =>
                  change({
                    ...value,
                    include: e.target.checked
                      ? [...value.include, o]
                      : value.include.filter((v) => v !== o),
                  })
                }
              />{" "}
              {o}
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              checked={value.supplemental}
              onChange={(e) =>
                change({ ...value, supplemental: e.target.checked })
              }
            />{" "}
            Supplemental context
          </label>
        </div>
      </details>
      <button className="link justify-self-start" onClick={() => change(reset)}>
        Reset to defaults
      </button>
      {!preferences && (
        <label>
          Instructions
          <textarea
            readOnly={preview}
            className="block w-full border rounded-lg p-3"
            maxLength={1500}
            value={value.instructions}
            onChange={(e) => change({ ...value, instructions: e.target.value })}
          />
        </label>
      )}
    </div>
  );
}
