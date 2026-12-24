import type { Settings } from "./panel";
import type { Result } from "../extraction/types";

export type Transfer = {
  courseId: string;
  settings: Settings;
  materials: (Pick<Result, "issue" | "passages"> & { name: string })[];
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
