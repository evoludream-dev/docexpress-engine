// SPDX-License-Identifier: AGPL-3.0-only
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  ShadingType,
} from "docx";
import { parseDocument } from "htmlparser2";
import type { AnyNode, Element } from "domhandler";
import { harmonize, substitute } from "./pdf-template.js";
const ACCENT = "1D4ED8";
const LINE = "E2E8F0";
const style = (n: Element, prop: string) =>
  new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, "i")
    .exec(n.attribs.style || "")?.[1]
    ?.trim();
const hasClass = (n: Element, c: string) =>
  (n.attribs.class || "").split(/\s+/).includes(c);

export async function generateDocx(
  template: string,
  values: Record<string, string>,
  title: string,
): Promise<Buffer> {
  const tree = parseDocument(substitute(harmonize(template), values));
  const blocks: (Paragraph | Table)[] = [];

  // `line.start` : rien n'a encore été écrit sur la ligne courante. Une
  // espace à cet endroit (après un <br/>) décalerait la ligne d'adresse.
  function runs(
    nodes: AnyNode[],
    bold = false,
    italics = false,
    line = { start: true },
    underline = false,
  ): TextRun[] {
    const out: TextRun[] = [];
    for (const n of nodes) {
      if (n.type === "text") {
        // Seuls les sauts saisis par l'utilisateur subsistent après
        // harmonize : ils deviennent des retours à la ligne.
        n.data.split("\n").forEach((part, i) => {
          if (i > 0) {
            out.push(new TextRun({ break: 1 }));
            line.start = true;
          }
          let text = part.replace(/\s+/g, " ");
          if (line.start) text = text.trimStart();
          if (!text) return;
          out.push(
            new TextRun({
              text,
              bold,
              italics,
              underline: underline ? {} : undefined,
            }),
          );
          line.start = false;
        });
        continue;
      }
      if (n.type !== "tag") continue;
      const el = n as Element;
      if (el.name === "br") {
        out.push(new TextRun({ break: 1 }));
        line.start = true;
        continue;
      }
      if (["script", "style", "img"].includes(el.name)) continue;
      const weight = style(el, "font-weight");
      out.push(
        ...runs(
          el.children,
          bold ||
            ["b", "strong"].includes(el.name) ||
            weight === "bold" ||
            Number(weight) >= 600,
          italics || ["i", "em"].includes(el.name),
          line,
          underline || el.name === "u",
        ),
      );
    }
    return out;
  }

  function paragraph(
    n: Element,
    extra: { bullet?: boolean; number?: number } = {},
  ) {
    const children = runs(n.children);
    if (extra.number && children.length)
      children.unshift(new TextRun(`${extra.number}. `));
    if (!children.length) return;
    const align = style(n, "text-align");
    const recipient = hasClass(n, "recipient");
    const subject = hasClass(n, "subject");
    const signName = hasClass(n, "sign-name");
    blocks.push(
      new Paragraph({
        children,
        heading:
          n.name === "h1"
            ? HeadingLevel.HEADING_1
            : n.name === "h2" || n.name === "h3"
              ? HeadingLevel.HEADING_2
              : undefined,
        alignment:
          n.name === "h1" || align === "center"
            ? AlignmentType.CENTER
            : align === "right" || hasClass(n, "place-date-right")
              ? AlignmentType.RIGHT
              : !subject && (hasClass(n, "facts") || n.name === "p")
                ? AlignmentType.JUSTIFIED
                : AlignmentType.LEFT,
        // Destinataire en retrait à droite, comme dans le PDF, plutôt que
        // chaque ligne alignée sur la marge droite.
        indent: recipient ? { left: 5200 } : undefined,
        bullet: extra.bullet ? { level: 0 } : undefined,
        border: subject
          ? {
              left: {
                style: BorderStyle.SINGLE,
                size: 18,
                color: ACCENT,
                space: 8,
              },
            }
          : undefined,
        shading:
          subject || hasClass(n, "facts")
            ? { type: ShadingType.CLEAR, fill: "F8FAFC", color: "auto" }
            : undefined,
        spacing: {
          after: extra.bullet || extra.number ? 60 : 180,
          before: recipient ? 240 : signName ? 360 : 0,
        },
        keepNext: n.name.startsWith("h") || subject,
        keepLines: true,
        widowControl: true,
      }),
    );
  }

  function table(n: Element) {
    const rows: TableRow[] = [];
    const visit = (nodes: AnyNode[]) => {
      for (const c of nodes) {
        if (c.type !== "tag") continue;
        const el = c as Element;
        if (el.name === "tr") {
          const cells = el.children.filter(
            (x): x is Element =>
              x.type === "tag" && ["td", "th"].includes((x as Element).name),
          );
          if (!cells.length) continue;
          rows.push(
            new TableRow({
              cantSplit: true,
              children: cells.map(
                (td) =>
                  new TableCell({
                    margins: { top: 60, bottom: 60, left: 100, right: 100 },
                    shading: style(el, "background")
                      ? {
                          type: ShadingType.CLEAR,
                          fill: "F1F5F9",
                          color: "auto",
                        }
                      : undefined,
                    children: [
                      new Paragraph({
                        children: runs(
                          td.children,
                          td.name === "th" ||
                            Number(style(td, "font-weight")) >= 600 ||
                            style(td, "font-weight") === "bold",
                        ),
                      }),
                    ],
                  }),
              ),
            }),
          );
        } else visit(el.children);
      }
    };
    visit(n.children);
    if (!rows.length) return;
    const border = { style: BorderStyle.SINGLE, size: 4, color: LINE };
    blocks.push(
      new Table({
        rows,
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: border,
          bottom: border,
          left: border,
          right: border,
          insideHorizontal: border,
          insideVertical: border,
        },
      }),
      new Paragraph({ children: [], spacing: { after: 120 } }),
    );
  }

  function walk(nodes: AnyNode[]) {
    for (const node of nodes) {
      if (node.type !== "tag") continue;
      const n = node as Element;
      if (n.name === "table") table(n);
      else if (hasClass(n, "blank"))
        blocks.push(new Paragraph({ children: [], spacing: { after: 180 } }));
      else if (n.name === "ol")
        n.children
          .filter(
            (c): c is Element =>
              c.type === "tag" && (c as Element).name === "li",
          )
          .forEach((li, i) => paragraph(li, { number: i + 1 }));
      else if (n.name === "li") paragraph(n, { bullet: true });
      else if (
        ["p", "h1", "h2", "h3"].includes(n.name) ||
        (n.name === "div" &&
          !n.children.some(
            (c) =>
              c.type === "tag" &&
              ["p", "div", "h1", "h2", "h3", "table", "ul", "ol"].includes(
                (c as Element).name,
              ),
          ))
      )
        paragraph(n);
      else walk(n.children);
    }
  }
  walk(tree.children);
  if (!blocks.length) throw Error("WORD_EMPTY");
  const doc = new Document({
    title,
    creator: "DocExpress Engine",
    styles: {
      default: {
        document: {
          run: { font: "Arial", size: 21, color: "1A1A1A" },
          paragraph: { spacing: { line: 276 } },
        },
        // Titres sobres, comme le PDF, au lieu du bleu par défaut de Word.
        heading1: {
          run: { font: "Georgia", size: 36, bold: true, color: "0F172A" },
          paragraph: { spacing: { before: 120, after: 280 } },
        },
        heading2: {
          run: { font: "Arial", size: 22, bold: true, color: "0F172A" },
          paragraph: { spacing: { before: 200, after: 100 } },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1000, right: 1000, bottom: 1000, left: 1000 },
          },
        },
        children: blocks,
      },
    ],
  });
  return Packer.toBuffer(doc);
}
