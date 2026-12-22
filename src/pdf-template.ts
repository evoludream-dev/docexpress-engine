// SPDX-License-Identifier: AGPL-3.0-only
import sanitizeHtml from "sanitize-html";
import { richToHtml } from "./rich-text.js";
// Shared PDF layout: wraps the document body template with A4-friendly CSS
// and substitutes {{placeholder}} tokens. Dates become long French format.

type Values = Record<string, unknown>;

const monthNames = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

function longFrenchDate(d: Date): string {
  const day = d.getDate();
  const dayStr = day === 1 ? "1er" : String(day);
  return `${dayStr} ${monthNames[d.getMonth()]} ${d.getFullYear()}`;
}

function formatValue(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  const s = String(raw).trim();
  if (!s) return "";
  // ISO-ish date detection (YYYY-MM-DD)
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d)
      return longFrenchDate(dt);
  }
  return escapeHtml(s);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Replace {{key}} tokens and {{#key}}...{{/key}} conditional blocks.
// {{{key}}} receives a formatted text (see rich-text.ts), escaped then converted.
export function substitute(template: string, values: Values): string {
  const lookup = (key: string) =>
    Object.hasOwn(values, key) ? values[key] : undefined;
  const visible = template.replace(
    /\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g,
    (_, key, inner) => {
      const v = lookup(key);
      return v == null || v === "" || v === false ? "" : inner;
    },
  );
  // A field value containing braces must never become another field reference.
  return visible.replace(/\{\{\{(\w+)\}\}\}|\{\{(\w+)\}\}/g, (_, rich, key) => {
    if (rich) return richToHtml(String(lookup(rich) ?? ""));
    if (key === "__date__") return longFrenchDate(new Date());
    return formatValue(lookup(key));
  });
}

const LENGTH =
  /^-?[\d.]+(px|pt|mm|em|rem|%)?(\s+-?[\d.]+(px|pt|mm|em|rem|%)?){0,3}$/;
const COLOR = /^(#[0-9a-f]{3,8}|[a-z]+)$/i;
const BORDER =
  /^(\d+(\.\d+)?(px|pt|mm)\s+(solid|dashed|dotted)\s+#[0-9a-f]{3,8}|none|0)$/i;
const SAFE_STYLES: Record<string, RegExp[]> = {
  "text-align": [/^(left|right|center|justify)$/],
  "text-transform": [/^(uppercase|lowercase|capitalize|none)$/],
  "font-size": [LENGTH],
  "font-weight": [/^(\d{3}|bold|normal)$/],
  "font-style": [/^(italic|normal)$/],
  color: [COLOR],
  background: [COLOR],
  "background-color": [COLOR],
  margin: [LENGTH],
  "margin-top": [LENGTH],
  "margin-bottom": [LENGTH],
  "margin-left": [LENGTH],
  "margin-right": [LENGTH],
  padding: [LENGTH],
  border: [BORDER],
  "border-radius": [LENGTH],
  "border-collapse": [/^(collapse|separate)$/],
  width: [LENGTH],
  display: [/^(grid|block|flex)$/],
  "grid-template-columns": [/^(1fr\s*){1,3}$/],
  gap: [LENGTH],
};

// Keep address line breaks supplied by the caller, not template indentation.
export function harmonize(template: string): string {
  return template.replace(/\s*\n\s*/g, " ");
}

export function renderDocumentHtml(
  bodyTemplate: string,
  values: Values,
  meta: { title: string },
): string {
  const body = sanitizeHtml(substitute(harmonize(bodyTemplate), values), {
    allowedTags: [
      "h1",
      "h2",
      "h3",
      "p",
      "div",
      "span",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "br",
      "ul",
      "ol",
      "li",
      "table",
      "thead",
      "tbody",
      "tr",
      "td",
      "th",
    ],
    allowedAttributes: { "*": ["class", "style"] },
    // Les modèles portent des styles de mise en page (signatures sur deux
    // colonnes, titres centrés, tableaux). Les retirer tous rendait ces
    // documents bruts ; seules ces propriétés passent, sans url() possible.
    // Les valeurs saisies par l'utilisateur sont échappées avant : elles ne
    // peuvent pas fabriquer d'attribut.
    allowedStyles: { "*": SAFE_STYLES },
  });
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(meta.title)}</title>
<style>

  @page {
    size: A4;
    margin: 16mm;
  }

  * { box-sizing: border-box; }

  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #1a1a1a;
    font-family: 'Source Sans 3', 'Helvetica Neue', Arial, sans-serif;
    font-size: 10.5pt;
    line-height: 1.45;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .page {
    padding: 0;
    min-height: 240mm;
    position: relative;
  }

  .header-grid {
    display: flex;
    justify-content: space-between;
    gap: 25mm;
    margin-top: 4mm;
    margin-bottom: 7mm;
  }
  .sender, .recipient {
    font-size: 9.8pt;
    line-height: 1.4;
    white-space: pre-line;
  }
  /* Destinataire à droite et un peu plus bas que l'expéditeur, comme dans
     une lettre française classique. */
  .recipient { text-align: left; flex: 0 0 72mm; margin-top: 12mm; }
  .header-grid > .recipient:first-child { margin-top: 0; }

  .place-date {
    text-align: left;
    margin: 0 0 6mm 0;
    font-size: 9.8pt;
    color: #334155;
  }
  .place-date-right { text-align: right; }

  h1.doc-title {
    font-family: 'Cormorant Garamond', Georgia, serif;
    text-align: center;
    font-size: 19pt;
    font-weight: 600;
    letter-spacing: 0.02em;
    margin: 4mm 0 7mm 0;
    color: #0f172a;
    border-bottom: 1px solid #cbd5e1;
    padding-bottom: 2.5mm;
  }

  p.subject {
    margin: 0 0 5mm 0;
    padding: 3mm 4mm;
    background: #f8fafc;
    border-left: 3px solid #1d4ed8;
    font-size: 10.2pt;
  }
  p.subject em,
  p.subject i {
    font-family: 'Source Sans 3', 'Helvetica Neue', Arial, sans-serif;
    font-style: normal;
    font-weight: 500;
    color: #475569;
    font-size: 9.4pt;
    letter-spacing: 0.01em;
  }

  p {
    margin: 0 0 2.8mm 0;
    text-align: left;
    hyphens: manual; overflow-wrap: anywhere;
  }

  p.facts {
    white-space: pre-wrap;
    background: #f8fafc;
    padding: 3mm 4mm;
    border-radius: 2mm;
    font-size: 10pt;
  }

  /* Texte rédigé par l'utilisateur (courrier libre) : aligné à gauche et
     sans césure, un mot coupé par la machine passant pour une faute. */
  .letter-body p, .letter-body li { text-align: left; hyphens: manual; }
  .letter-body ul, .letter-body ol { margin: 0 0 2.8mm 0; padding-left: 6mm; }
  .letter-body li { margin-bottom: 1mm; }

  .attestation p { margin-bottom: 4mm; }

  table {
    width: 100%;
    border-collapse: collapse;
    margin: 3mm 0 4mm 0;
    font-size: 9.8pt;
  }
  td, th {
    padding: 1.6mm 2.5mm;
    border: 1px solid #e2e8f0;
    text-align: left;
    vertical-align: top;
  }
  h2 { font-size: 11pt; margin: 5mm 0 2mm 0; }

  .signature {
    margin-top: 9mm;
    break-inside: avoid;
  }
  p, li { orphans: 3; widows: 3; }
  ul, ol, table, .header-grid, p.subject { break-inside: avoid; }
  .sign-name {
    margin-top: 13mm;
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-size: 13pt;
    color: #0f172a;
  }
  .signature-double {
    display: flex;
    justify-content: space-between;
    gap: 20mm;
  }

  .footer {
    position: absolute;
    bottom: 7mm;
    left: 15mm;
    right: 15mm;
    font-size: 7pt;
    color: #aaaaaa;
    text-align: center;
  }
</style>
</head>
<body>
  <div class="page">
    ${body}
  </div>
</body>
</html>`;
}
