import { mkdir, writeFile } from "node:fs/promises";
import puppeteer from "puppeteer";
import {
  renderDocumentHtml,
  generatePdf,
  generateDocx,
} from "../dist/index.js";
import { template, values, title } from "./letter.mjs";

await mkdir("output", { recursive: true });
await writeFile(
  "output/letter.html",
  renderDocumentHtml(template, values, { title }),
);
await writeFile(
  "output/letter.docx",
  await generateDocx(template, values, title),
);
const browser = await puppeteer.launch();
try {
  await writeFile(
    "output/letter.pdf",
    await generatePdf(browser, template, values, title),
  );
} finally {
  await browser.close();
}
console.log(
  "Generated output/letter.html, output/letter.docx and output/letter.pdf",
);
