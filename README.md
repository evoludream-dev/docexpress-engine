<div align="center">
  <h1>DocExpress Engine</h1>
  <p><strong>One French letter. Three usable formats.</strong></p>
  <p>Un moteur TypeScript pour générer des courriers en français en HTML, PDF A4 et Word modifiable.</p>
  <p><a href="#quick-start">Quick start</a> · <a href="examples/letter.mjs">Example</a> · <a href="CONTRIBUTING.md">Contribute</a> · <a href="COMMERCIAL.md">Licensing</a></p>
</div>

<table>
<tr>
<td width="45%"><a href="docs/preview.png"><img alt="French letter requesting a room for a bicycle repair workshop" src="docs/preview.png"></a></td>
<td valign="top">

### A room for a repair workshop

A neighbourhood association needs a room for twelve people. One template produces a browser preview, a printable letter and an editable Word file.

The engine formats **1er mars 2027**, preserves address lines and omits the reply paragraph when the contact field is empty.

[Read the template](examples/letter.mjs) or open the preview to see the finished page. All example data is fictional.

</td>
</tr>
</table>

## Quick start

Use Node.js 22.12 or later and npm. The demo uses Puppeteer and requires Chrome’s system libraries and a working browser sandbox. The explicit browser installation step also works when npm skips dependency install scripts. Rendering requires no account, database or API key.

```sh
git clone https://github.com/evoludream-dev/docexpress-engine.git
cd docexpress-engine
npm ci
npx puppeteer browsers install chrome
npm test
npm run demo
```

Open `output/letter.html`, `output/letter.pdf` and `output/letter.docx`. Edit [the example data](examples/letter.mjs) and run the demo again. Remove `reply` to see the optional paragraph disappear.

## Use the engine

From a built checkout, run this example as an ES module in the project root.

```js
import { renderDocumentHtml, generateDocx } from "./dist/index.js";
import { writeFile } from "node:fs/promises";

const template = "<p>Bonjour {{name}},</p><p>Rendez-vous le {{day}}.</p>";
const values = { name: "Camille", day: "2027-03-01" };
const title = "Confirmation";
await writeFile("letter.html", renderDocumentHtml(template, values, { title }));
await writeFile("letter.docx", await generateDocx(template, values, title));
```

For PDF, pass a running Puppeteer browser to `generatePdf(browser, template, values, title)`. The engine closes its page. Your application closes the browser. See [the complete demo](examples/demo.mjs).

| Template syntax | Behaviour |
| --- | --- |
| `{{name}}` | Escaped text. Valid ISO calendar dates become French dates. |
| `{{__date__}}` | Current date in the host timezone. |
| `{{#reply}}…{{/reply}}` | Optional block. Missing, empty or false values hide it. Zero remains visible. |
| `{{{details}}}` | Formatted text with emphasis, paragraphs and lists. HTML input stays text. |

Use trusted templates with placeholders in text nodes. Avoid nested conditions. Use paragraphs for Word output. Word recreates the document structure and can paginate differently from Chromium. Supply your own validated content. This library does not check legal suitability.

## Project scope

Extracted from the rendering code of [DocExpress](https://docexpress.fr), an independent French document service. This standalone edition includes the rendering library, synthetic example and tests. The hosted application and its administrative catalogue remain private.

[Report security concerns privately](SECURITY.md). For other feedback, use fictional examples in [GitHub Issues](https://github.com/evoludream-dev/docexpress-engine/issues).

## Licence

Copyright © 2026 Manuel Perales. Available under [GNU AGPL version 3 only](LICENSE) or a [separately negotiated commercial licence](COMMERCIAL.md). Dependencies retain their respective licences.
