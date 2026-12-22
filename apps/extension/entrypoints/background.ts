import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message, sender, respond) => {
    if (
      message.type !== "open-panel" ||
      sender.tab?.windowId === undefined ||
      sender.frameId !== 0 ||
      !sender.url?.match(
        /^https:\/\/elearn\.ucr\.edu\/courses\/\d+\/modules\/?(?:[?#]|$)/,
      )
    )
      return;
    // Open immediately while Chrome still recognizes the toolbar click.
    browser.sidePanel.open({ windowId: sender.tab.windowId }).then(
      () => respond(true),
      () => respond(false),
    );
    return true;
  });
});
