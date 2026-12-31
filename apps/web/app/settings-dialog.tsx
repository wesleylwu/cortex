import { Dialog, Tabs } from "radix-ui";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "./button";
import { GuideFormat, guideDefaults } from "./guide-settings";

import type { Preset } from "./snapshot";

export function ThemeToggle({
  value,
  change,
}: {
  value: "light" | "dark" | "system";
  change: (next: "light" | "dark") => void | Promise<void>;
}) {
  const [failed, fail] = useState(false);
  const [systemDark, setSystemDark] = useState(false);
  useEffect(() => {
    if (value !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [value]);
  const dark = value === "dark" || (value === "system" && systemDark);
  const next = dark ? "light" : "dark";
  return (
    <div>
      <Button
        variant="secondary"
        onClick={async () => {
          fail(false);
          try {
            await change(next);
          } catch {
            fail(true);
          }
        }}
      >
        {next === "dark" ? "Dark mode" : "Light mode"}
      </Button>
      {failed && <span role="alert">Could not save theme.</span>}
    </div>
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
}: {
  panel: AccountPanel;
  email: string;
  saveDefaults: (value: Preset["value"]) => Promise<void> | void;
  sync: string;
  allowance: string;
  appearance: ReactNode;
  preferred?: Preset["value"];
}) {
  const [value, change] = useState(() => guideDefaults(preferred));
  const [message, report] = useState("");
  async function save() {
    try {
      const { instructions: _, ...format } = value;
      await saveDefaults(format);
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
              <h3>Generation usage</h3>
              <p>{allowance}</p>
              <GuideFormat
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
              {sync && <p role="status">{sync}</p>}
              {!panel.sample && (
                <>
                  <p>
                    Files, drafts and device-only guides stay here. Saved guides,
                    citation excerpts and preferences can sync to your account.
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
