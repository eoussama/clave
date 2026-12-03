// Just enough Markdown for PRIVACY.md: headings, paragraphs, lists, bold,
// italics, code and links. Text is escaped before anything is turned into tags.

/**
 * Escapes text for HTML.
 *
 * @param text The text.
 * @returns The escaped text.
 */
function escape(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\"", "&quot;");
}

/**
 * Renders the inline parts of a line.
 *
 * @param text One block's text.
 * @returns HTML.
 */
function inline(text: string): string {
  return escape(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?![*\w])/g, "$1<em>$2</em>")
    .replace(/(^|\W)_([^_]+)_(?=\W|$)/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\((https?:[^)\s]*)\)/g, "<a href=\"$2\" target=\"_blank\" rel=\"noopener noreferrer\">$1</a>")
    .replace(/\[([^\]]+)\]\(((?:mailto:|\/|#)[^)\s]*)\)/g, "<a href=\"$2\">$1</a>");
}

/**
 * Renders a list's items, each joined back into one line.
 *
 * @param block The list, one item per line, with its continuation lines.
 * @param marker What starts an item, as a pattern (`[-*] `).
 * @returns The items' HTML.
 */
function items(block: string, marker: string): string {
  return block
    .split(new RegExp(`\\n(?=${marker})`))
    .map(item => `<li>${inline(item.replace(new RegExp(`^${marker}`), "").replace(/\n\s*/g, " "))}</li>`)
    .join("");
}

/**
 * Renders Markdown to HTML.
 *
 * @param markdown The Markdown.
 * @param shift How many levels to lower headings by (1 turns `#` into `<h2>`).
 * @returns HTML.
 */
export function renderMarkdown(markdown: string, shift = 0): string {
  const blocks = markdown.replaceAll("\r\n", "\n").trim().split(/\n{2,}/);

  return blocks.map((block) => {
    const heading = /^(#{1,6}) (.*)$/.exec(block);

    if (heading !== null) {
      const level = Math.min(6, heading[1]!.length + shift);

      return `<h${level}>${inline(heading[2]!)}</h${level}>`;
    }

    if (/^[-*] /.test(block)) {
      return `<ul>${items(block, "[-*] ")}</ul>`;
    }

    if (/^\d+\. /.test(block)) {
      return `<ol>${items(block, "\\d+\\. ")}</ol>`;
    }

    return `<p>${inline(block.replace(/\n/g, " "))}</p>`;
  }).join("\n");
}
