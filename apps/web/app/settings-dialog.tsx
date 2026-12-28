import { Dialog, Tabs } from "radix-ui";
import { useState, type ReactNode } from "react";
import { Button } from "./button";
import {
  GuideSettings,
  SavedPresets,
  reusableSettings,
  guideDefaults,
} from "./guide-settings";

import type { Preset } from "./snapshot";

export function ThemeSelect({
  value,
  change,
}: {
  value: string;
  change: (next: "light" | "dark" | "system") => void | Promise<void>;
}) {
  const [failed, fail] = useState(false);
  return (
    <label>
      Theme
      <select
        value={value}
        onChange={async (e) => {
          fail(false);
          try {
            await change(e.target.value as "light" | "dark" | "system");
          } catch {
            fail(true);
          }
        }}
      >
        <option value="light">Light</option>
        <option value="dark">Dark</option>
        <option value="system">System</option>
      </select>
      {failed && <span role="alert">Could not save theme.</span>}
    </label>
  );
}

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
  const [value, change] = useState(() => guideDefaults(preferred));
  const [message, report] = useState("");
  async function save() {
    try {
      await saveDefaults(reusableSettings(value));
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
              <h3>AI usage</h3>
              <p>{allowance}</p>
              {!panel.sample && (
                <SavedPresets
                  presets={presets}
                  apply={(value) => {
                    change(guideDefaults(value));
                    report("");
                  }}
                />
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
