export interface Source {
  id: string;
  title: string;
}
export interface Section {
  id: string;
  title: string;
  text: string;
  takeaway?: string;
  citations: { source: Source; location: string; excerpt: string }[];
  practice?: { question: string; answer: string };
}
export interface Guide {
  id: string;
  title: string;
  course: string;
  sections: Section[];
}

export function sourcesFor(guide: Guide) {
  return [
    ...new Map(
      guide.sections.flatMap((section) =>
        section.citations.map(({ source }) => [source.id, source] as const),
      ),
    ).values(),
  ];
}
