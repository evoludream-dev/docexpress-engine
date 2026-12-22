// SPDX-License-Identifier: AGPL-3.0-only
/**
 * Texte mis en forme du courrier libre.
 *
 * La saisie reste du texte, jamais du HTML : **gras**, *italique*,
 * __souligné__, lignes « - » (puces) ou « 1. » (numérotées), ligne vide entre
 * deux paragraphes. L'éditeur affiche ce balisage mis en forme ; le PDF et le
 * Word le reçoivent converti ici, après échappement — un « <b> » tapé par
 * l'utilisateur reste du texte.
 *
 * Module partagé navigateur / serveur : aucune dépendance Node.
 */

const escapeHtml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

function inline(s: string): string {
  return escapeHtml(s)
    .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, "<strong>$1</strong>")
    .replace(/__(?=\S)([\s\S]*?\S)__/g, "<u>$1</u>")
    .replace(
      /(?<![*\w])\*(?=[^\s*])([\s\S]*?[^\s*])\*(?![*\w])/g,
      "<em>$1</em>",
    );
}

const BULLET = /^\s*[-•]\s+/;
const NUMBER = /^\s*\d{1,3}[.)]\s+/;

/**
 * Balisage → HTML. Les paragraphes sont séparés par une ligne vide ; chaque
 * paire de sauts en plus est une ligne laissée vide par l'utilisateur, rendue
 * telle quelle dans la lettre. `editor` la rend éditable (<br> au lieu d'une
 * espace insécable).
 */
export function richToHtml(text: string, editor = false): string {
  const blocks = text.replace(/\r\n?/g, "\n").trim().split("\n\n");
  const out: string[] = [];
  for (const raw of blocks) {
    const block = raw.replace(/^\n+/, "");
    if (!block.trim()) {
      out.push(editor ? "<p><br></p>" : '<p class="blank">&nbsp;</p>');
      continue;
    }
    let text: string[] = [];
    let list: { tag: "ul" | "ol"; items: string[] } | null = null;
    const flush = () => {
      if (text.length) out.push(`<p>${text.map(inline).join("<br/>")}</p>`);
      if (list)
        out.push(
          `<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join("")}</${list.tag}>`,
        );
      text = [];
      list = null;
    };
    for (const line of block.split("\n")) {
      const tag = BULLET.test(line) ? "ul" : NUMBER.test(line) ? "ol" : null;
      if (!tag) {
        if (list) flush();
        text.push(line.trim());
        continue;
      }
      if (text.length || (list && list.tag !== tag)) flush();
      list ??= { tag, items: [] };
      list.items.push(line.replace(tag === "ul" ? BULLET : NUMBER, ""));
    }
    flush();
  }
  const html = out.join("");
  return editor && !html ? "<p><br></p>" : html;
}
