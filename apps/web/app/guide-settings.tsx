import {
  defaults,
  templates,
  options,
  type Settings,
} from "../../extension/canvas/panel";

export function GuideSettings({
  value,
  change,
}: {
  value: Settings;
  change: (s: Settings) => void;
}) {
  return (
    <div className="grid gap-3">
      <h3>Guide settings</h3>
      <div className="flex flex-wrap gap-4">
        <label>
          Template{" "}
          <select
            value={value.template}
            onChange={(e) =>
              change({
                ...defaults(e.target.value),
                instructions: value.instructions,
              })
            }
          >
            {templates.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Depth{" "}
          <select
            value={value.depth}
            onChange={(e) => change({ ...value, depth: e.target.value })}
          >
            <option>Concise</option>
            <option>Standard</option>
            <option>Detailed</option>
          </select>
        </label>
        <label>
          Order{" "}
          <select
            value={value.order}
            onChange={(e) => change({ ...value, order: e.target.value })}
          >
            <option>Topic</option>
            <option>Course order</option>
          </select>
        </label>
      </div>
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
      <label>
        Instructions
        <textarea
          className="block w-full border rounded-lg p-3"
          maxLength={1500}
          value={value.instructions}
          onChange={(e) => change({ ...value, instructions: e.target.value })}
        />
      </label>
    </div>
  );
}
