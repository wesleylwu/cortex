export interface Source {
  localFile?: File;
  key: string;
  title: string;
  href: string;
  kind: "page" | "file" | "slides" | "document";
  text?: string;
  images?: number;
  issue?: string;
}
export interface Passage {
  location: string;
  text: string;
  warning?: string;
}
export interface Result {
  source: Source;
  passages: Passage[];
  issue?: string;
}

export const maxBytes = 50 * 1024 * 1024;
