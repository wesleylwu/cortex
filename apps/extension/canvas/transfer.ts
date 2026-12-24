import type { Settings } from "./panel";
import type { Result } from "../extraction/types";

export type Transfer = {
  courseId: string;
  settings: Settings;
  materials: (Pick<Result, "issue" | "passages"> & {
    name: string;
    url?: string;
  })[];
  quick: boolean;
};

declare global {
  interface Window {
    cortexAccount?: () => Promise<
      { id: string; email: string; session: string } | undefined
    >;
    receiveCanvas?: (session: string, data: Transfer) => Promise<boolean>;
  }
}

export function canvasLink(href: string, course: string) {
  const url = URL.parse(href);
  if (
    !url ||
    url.origin !== "https://elearn.ucr.edu" ||
    !url.pathname.startsWith("/courses/" + course + "/")
  )
    return;
  if (
    /^\/courses\/\d+\/(?:pages\/[\w-]+|files\/\d+|modules\/items\/\d+)$/.test(
      url.pathname,
    )
  )
    return url.origin + url.pathname;
}
