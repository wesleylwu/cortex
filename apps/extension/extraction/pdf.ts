import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { readPDF as read } from "./read";

export const readPDF = read.bind(null, workerUrl);
