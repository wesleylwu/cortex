import type { Guide } from "../../components/guide";
export const samples: Guide[] = [
  {
    id: "sample-0",
    title: "Cell division & the cell cycle",
    course: "BIOL 005A",
    sections: [
      {
        id: "0",
        title: "Cell division",
        text: "Mitosis separates duplicated chromosomes into two nuclei.",
        takeaway:
          "The two daughter nuclei normally receive identical sets of chromosomes.",
        practice: {
          question: "What separates during mitosis?",
          answer: "Sister chromatids.",
        },
        citations: [
          {
            source: {
              id: "0",
              title: "Cell division \u00b7 slides.pdf",
            },
            location: "Page 4",
            excerpt:
              "The two daughter nuclei normally receive identical sets of chromosomes.",
          },
        ],
      },
      {
        id: "1",
        title: "The cell cycle",
        text: "DNA replication takes place during S phase.",
        takeaway: "The cell copies its DNA before entering mitosis.",
        practice: {
          question: "When does replication occur?",
          answer: "During S phase.",
        },
        citations: [
          {
            source: {
              id: "1",
              title: "Lecture notes",
            },
            location: "Canvas page",
            excerpt: "The cell copies its DNA before entering mitosis.",
          },
        ],
      },
      {
        id: "2",
        title: "Cell cycle checkpoints",
        text: "The spindle checkpoint delays separation until chromosomes are attached correctly.",
        takeaway: "Chromosome attachment is checked before anaphase.",
        practice: {
          question: "What does the checkpoint protect against?",
          answer: "Unequal chromosome distribution.",
        },
        citations: [
          {
            source: {
              id: "2",
              title: "Mitosis checkpoint slides.pdf",
            },
            location: "Slide 8",
            excerpt: "Chromosome attachment is checked before anaphase.",
          },
        ],
      },
    ],
  },
  {
    id: "sample-1",
    title: "Mendelian genetics",
    course: "BIOL 005A",
    sections: [
      {
        id: "3",
        title: "Mendelian genetics",
        text: "An offspring inherits one allele per gene from each parent.",
        takeaway: "Alleles separate during gamete formation.",
        practice: {
          question: "How many alleles does each parent contribute?",
          answer: "One per gene in this example.",
        },
        citations: [
          {
            source: {
              id: "3",
              title: "Genetics primer.pdf",
            },
            location: "Page 4",
            excerpt: "Alleles separate during gamete formation.",
          },
        ],
      },
    ],
  },
  {
    id: "sample-2",
    title: "DNA structure",
    course: "BIOL 005A",
    sections: [
      {
        id: "4",
        title: "DNA structure",
        text: "Complementary bases pair across the two strands of DNA.",
        takeaway: "Adenine pairs with thymine and guanine pairs with cytosine.",
        practice: {
          question: "Which base pairs with adenine?",
          answer: "Thymine.",
        },
        citations: [
          {
            source: {
              id: "4",
              title: "DNA structure.pdf",
            },
            location: "Page 4",
            excerpt:
              "Adenine pairs with thymine and guanine pairs with cytosine.",
          },
        ],
      },
    ],
  },
];
