import { Atom, Dna, Workflow } from "lucide-react";

const cs = {
  code: "CS 141",
  name: "Algorithms",
  color: "lavender",
  Icon: Workflow,
};
const bio = {
  code: "BIOL 005A",
  name: "Cell Biology",
  color: "mint",
  Icon: Dna,
};
const physics = {
  code: "PHYS 040A",
  name: "Physics",
  color: "butter",
  Icon: Atom,
};
export const courses = [cs, bio, physics];

export const samples = [
  {
    course: cs,
    title: "Graph algorithms",
    sources: 6,
    opened: "12 min ago",
    progress: 68,
    favorite: true,
    excerpt:
      "Breadth-first search visits vertices in order of distance from the starting vertex.",
  },
  {
    course: bio,
    title: "Cellular respiration",
    sources: 4,
    opened: "Yesterday",
    progress: 42,
    favorite: false,
    excerpt: "Glycolysis splits glucose into two molecules of pyruvate.",
  },
  {
    course: physics,
    title: "Forces & motion",
    sources: 5,
    opened: "2 days ago",
    progress: 25,
    favorite: false,
    excerpt:
      "A free-body diagram shows all external forces acting on one object.",
  },
  {
    course: cs,
    title: "Dynamic programming",
    sources: 3,
    opened: "4 days ago",
    progress: 90,
    favorite: true,
    excerpt: "Memoization stores the answers to overlapping subproblems.",
  },
  {
    course: bio,
    title: "Cell membranes",
    sources: 5,
    opened: "6 days ago",
    progress: 60,
    favorite: false,
    excerpt: "The phospholipid bilayer forms a selectively permeable barrier.",
  },
  {
    course: physics,
    title: "Energy conservation",
    sources: 2,
    opened: "1 week ago",
    progress: 100,
    favorite: false,
    excerpt: "In free fall, potential energy converts to kinetic energy.",
  },
  {
    course: bio,
    title: "DNA replication",
    sources: 3,
    opened: "2 weeks ago",
    progress: 0,
    favorite: true,
    excerpt: "Helicase separates the two strands of the double helix.",
  },
];
export type Guide = (typeof samples)[number];
