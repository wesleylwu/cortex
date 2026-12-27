"use client";

import { createContext, useContext, useState } from "react";
import { Dialog } from "radix-ui";
import { Button } from "./button";

type Action = {
  title: string;
  submit: string;
} & ({ field: string; initial?: string } | { warning: string });
type Ask = (action: Action) => Promise<string | null>;
const Actions = createContext<Ask | null>(null);

export function useActionDialog() {
  const ask = useContext(Actions);
  if (!ask) throw new Error("Missing ActionDialogs");
  return ask;
}

export function ActionDialogs({ children }: { children: React.ReactNode }) {
  const [request, setRequest] = useState<{
    action: Action;
    resolve: (value: string | null) => void;
    trigger: Element | null;
  }>();
  const ask: Ask = (action) =>
    new Promise((resolve) => {
      setRequest({ action, resolve, trigger: document.activeElement });
    });

  function finish(value: string | null) {
    request?.resolve(value);
    setRequest(undefined);
  }

  return (
    <Actions.Provider value={ask}>
      {children}
      {request && (
        <Dialog.Root open onOpenChange={() => finish(null)}>
          <Dialog.Portal>
            <Dialog.Overlay className="overlay" />
            <Dialog.Content
              className="modal"
              {...("field" in request.action
                ? { "aria-describedby": undefined }
                : {})}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                if (request.trigger instanceof HTMLElement)
                  request.trigger.focus();
              }}
            >
              <Dialog.Title>{request.action.title}</Dialog.Title>
              <form
                className="grid"
                onSubmit={(event) => {
                  event.preventDefault();
                  const value = new FormData(event.currentTarget).get("value");
                  finish(value === null ? "confirmed" : String(value).trim());
                }}
              >
                {"field" in request.action ? (
                  <label>
                    {request.action.field}
                    <input
                      name="value"
                      required
                      pattern=".*\S.*"
                      defaultValue={request.action.initial}
                    />
                  </label>
                ) : (
                  <Dialog.Description>
                    {request.action.warning}
                  </Dialog.Description>
                )}
                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => finish(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant={"warning" in request.action ? "danger" : "default"}
                  >
                    {request.action.submit}
                  </Button>
                </div>
              </form>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </Actions.Provider>
  );
}
