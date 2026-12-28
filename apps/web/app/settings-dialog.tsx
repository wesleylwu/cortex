import { Dialog, Tabs } from "radix-ui";
import { useState, type ReactNode } from "react";
import { defaults } from "../../extension/canvas/panel";
import { Button } from "./button";
import { GuideSettings } from "./guide-settings";

import type { Preset } from "./snapshot";

export type AccountPanel = {
  show: (open: boolean) => void;
  form: ReactNode;
  alert: ReactNode;
  remove?: () => void;
  sample?: boolean;
};

export function SettingsDialog({
  panel,
  email,
  saveDefaults,
  sync,
  allowance,
  appearance,
  preferred,
  presets,
}: {
  panel: AccountPanel;
  email: string;
  saveDefaults: (value: Preset["value"]) => Promise<void> | void;
  sync: string;
  allowance: string;
  appearance: ReactNode;
  preferred?: Preset["value"];
  presets: Preset[];
}) {
  const [value, change] = useState(() => ({ ...defaults(), ...preferred }));
  const [message, report] = useState("");
  async function save() {
    const { template, depth, order, include, supplemental } = value;
    try {
      await saveDefaults({ template, depth, order, include, supplemental });
      report("Defaults saved for new guides.");
    } catch {
      report("Could not save defaults. Check browser storage.");
    }
  }
  return (
    <Dialog.Root open onOpenChange={panel.show}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="modal settings-panel">
          <div className="flex items-center justify-between">
            <Dialog.Title>Settings</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="secondary">Close</Button>
            </Dialog.Close>
          </div>
          <Dialog.Description>{email}</Dialog.Description>
          {panel.alert}
          <Tabs.Root defaultValue={panel.sample ? "Appearance" : "Account"}>
            <Tabs.List aria-label="Settings categories">
              {[
                "Account",
                "Appearance",
                "Study preferences",
                "Data & privacy",
              ].map((name) => (
                <Tabs.Trigger key={name} value={name}>
                  {name}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
            <Tabs.Content value="Account" forceMount>
              {panel.form}
            </Tabs.Content>
            <Tabs.Content value="Appearance">{appearance}</Tabs.Content>
            <Tabs.Content value="Study preferences">
              {allowance && <h3>AI usage</h3>}
              <p>{allowance}</p>
              {!panel.sample && (
                <label>
                  Saved presets
                  <select
                    value=""
                    onChange={(e) => {
                      const preset = presets.find(
                        (p) => p.id === e.target.value,
                      );
                      if (preset) {
                        change({ ...defaults(), ...preset.value });
                        report("");
                      }
                    }}
                  >
                    <option value="">
                      {presets.length ? "Apply a preset" : "No saved presets"}
                    </option>
                    {presets.map((p) => (
                      <option key={p.id}>{p.id}</option>
                    ))}
                  </select>
                </label>
              )}
              <GuideSettings
                preferences
                value={value}
                change={(next) => {
                  change(next);
                  report("");
                }}
              />
              <Button onClick={save}>Save defaults</Button>
              {message && <p role="status">{message}</p>}
            </Tabs.Content>
            <Tabs.Content value="Data & privacy">
              <h3>Storage and sync</h3>
              <p role="status">{sync}</p>
              {!panel.sample && (
                <>
                  {" "}
                  <p>
                    Offline outlines, files and drafts stay on this device.
                    Other guides, citation excerpts and preferences sync to your
                    account.
                  </p>
                  <p>
                    Signing out clears local data. Save anything you need before
                    signing out.
                  </p>
                  <Button variant="danger" onClick={panel.remove}>
                    Delete account
                  </Button>
                </>
              )}
            </Tabs.Content>
          </Tabs.Root>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
