// SPDX-License-Identifier: AGPL-3.0-only
import { renderDocumentHtml } from "./pdf-template.js";
export { renderDocumentHtml, substitute } from "./pdf-template.js";
export { generateDocx } from "./docx.js";

// The caller owns the browser and its sandbox policy.
interface Browser {
  newPage(): Promise<{
    setJavaScriptEnabled(enabled: boolean): Promise<void>;
    setOfflineMode(enabled: boolean): Promise<void>;
    setContent(html: string): Promise<void>;
    pdf(options: {
      format: "A4";
      printBackground: true;
      preferCSSPageSize: true;
    }): Promise<Uint8Array>;
    close(): Promise<void>;
  }>;
}

export async function generatePdf(
  browser: Browser,
  template: string,
  values: Record<string, unknown>,
  title: string,
): Promise<Uint8Array> {
  const html = renderDocumentHtml(template, values, { title });
  const page = await browser.newPage();
  try {
    await page.setJavaScriptEnabled(false);
    await page.setOfflineMode(true);
    await page.setContent(html);
    return await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
    });
  } finally {
    await page.close();
  }
}
