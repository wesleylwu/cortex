import { useSyncExternalStore } from "react";

const destination = "cortex-destination";
const valid =
  /^\/(?:home|library|create|(?:courses|folders)(?:\/[^/?#]+)?|guides\/[^/?#]+)(?:\?[^#]*)?$/;

// A magic link may open in a fresh tab. Match the browser-wide PKCE flow.
const authTarget = "cortex-auth-destination";
export function rememberAuthTarget() {
  localStorage.setItem(authTarget, pendingDestination() ?? "");
}
export function restoreAuthTarget() {
  const path = localStorage.getItem(authTarget);
  localStorage.removeItem(authTarget);
  if (path && valid.test(path)) sessionStorage.setItem(destination, path);
}

function address() {
  return location.pathname + location.search;
}

function subscribe(update: () => void) {
  window.addEventListener("popstate", update);
  window.addEventListener("workspace-navigation", update);
  return () => {
    window.removeEventListener("popstate", update);
    window.removeEventListener("workspace-navigation", update);
  };
}

type WorkspaceOrigin = { path: string; generated?: boolean };

export function visit(path: string, replace = false, origin?: WorkspaceOrigin) {
  if (address() === path) return;
  history[replace ? "replaceState" : "pushState"](origin ?? null, "", path);
  window.dispatchEvent(new Event("workspace-navigation"));
}

function workspaceOrigin(fallback: string) {
  const origin = address();
  const path = /^\/(?:home|library|(?:folders|courses)\/[^/?]+)(?:\?|$)/.test(origin)
    ? origin
    : location.pathname === "/create"
      ? history.state?.path ?? fallback
      : fallback;
  return path;
}

export function visitCreator(query = "") {
  visit("/create" + query, false, { path: workspaceOrigin("/library") });
}

export function visitGuide(id: string, generated = false, fallback = "/library") {
  const path = workspaceOrigin(fallback);
  visit("/guides/" + encodeURIComponent(id), false, { path, generated });
}

export function guideReturn(): WorkspaceOrigin {
  return history.state?.path ? history.state : { path: "/library" };
}

export function signInRoute(remember: boolean) {
  if (remember && valid.test(address()))
    sessionStorage.setItem(destination, address());
  if (!remember) {
    sessionStorage.removeItem(destination);
    localStorage.removeItem(authTarget);
  }
  visit("/account", true);
}

export function pendingDestination() {
  const target = sessionStorage.getItem(destination);
  return target && valid.test(target) ? target : null;
}

export function enterWorkspace(fallback = "/home") {
  const target = pendingDestination();
  sessionStorage.removeItem(destination);
  if (location.pathname === "/account") visit(target ?? fallback, true);
}

export function useRoute() {
  const url = useSyncExternalStore(subscribe, address, () => "/account");
  const [path, query] = url.split("?");
  const params = new URLSearchParams(query);
  const [, section, segment] = path.split("/");
  let id = "";
  try {
    id = decodeURIComponent(segment ?? "");
  } catch {
    /* Invalid bookmark */
  }
  return { section, id, params };
}
