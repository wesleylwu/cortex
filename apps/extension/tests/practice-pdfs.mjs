// Regenerate the small fictional PDFs bundled with the practice course.
import { writeFileSync } from "node:fs";
function pdf(name, pages) {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => 4 + 2 * i + " 0 R").join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  for (const [i, [title, ...lines]] of pages.entries()) {
    const stream = `0.99 0.98 0.97 rg 0 0 720 405 re f
BT /F1 14 Tf 0.65 0.18 0.2 rg 48 346 Td (CORTEX    /    BIOLOGY 101                                     ${i + 1} of ${pages.length}) Tj
/F1 28 Tf 0.15 0.14 0.16 rg 0 -70 Td (${title}) Tj
/F1 18 Tf ${lines.map((line) => "0 -44 Td (" + line + ") Tj").join("\n")} ET\n`;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 720 405] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    );
  }
  let data = "%PDF-1.4\n",
    xref = "0000000000 65535 f \n";
  objects.forEach((obj, i) => {
    xref += String(data.length).padStart(10, "0") + " 00000 n \n";
    data += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  writeFileSync(
    new URL("../public/practice/" + name + ".pdf", import.meta.url),
    data +
      `xref\n0 ${objects.length + 1}\n${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${data.length}\n%%EOF\n`,
  );
}
pdf("reading", [
  [
    "Chloroplast structure",
    "Thylakoids are membrane sacs inside chloroplasts.",
    "Stacks of thylakoids are called grana.",
  ],
  [
    "The stroma",
    "The stroma is the fluid around the thylakoids.",
    "The Calvin cycle takes place in the stroma.",
  ],
]);
pdf("slides", [
  [
    "Light reactions",
    "Chlorophyll absorbs light energy.",
    "Water splitting releases oxygen.",
  ],
  ["Chemical energy", "ATP and NADPH carry energy into the Calvin cycle."],
  [
    "Carbon fixation",
    "Rubisco helps incorporate carbon dioxide into organic molecules.",
  ],
]);
