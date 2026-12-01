/*
 * The site's hand-rolled markdown: a block parser, an HTML renderer and a
 * plain-text view of the paragraphs (used to narrate a post).
 *
 * No imports on purpose: scripts/narrate.ts loads this file straight from Node.
 */

type Block =
  | { type: "paragraph"; text: string }
  | { type: "figure"; src: string; alt: string; caption?: string }
  | { type: "heading"; level: number; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "blockquote"; blocks: Block[] }
  | { type: "code"; lang: string; code: string }
  | { type: "hr" };

/** `![alt](src)` or `![alt](src "title")`. */
const IMAGE = /!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?\)/;
const IMAGES = new RegExp(IMAGE.source, "g");
const IMAGE_ONLY = new RegExp(`^${IMAGE.source}$`);
const LINKS = /\[([^\]]+)\]\(([^)]+)\)/g;
const INLINE_CODE = /`([^`]+)`/g;
const BOLD = /\*\*([\s\S]+?)\*\*/g;
const ITALIC_STAR = /\*([\s\S]+?)\*/g;
const ITALIC_UNDERSCORE = /_([\s\S]+?)_/g;

function escapeHtml(input: string) {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Sketches are Excalidraw exports: dark strokes on a transparent background.
 * Export them with "Background" turned off, otherwise the dark theme's invert
 * filter (see prose.css) turns the white backdrop black instead of blending in.
 */
function renderImage(src: string, alt: string) {
  const sketch = /\.svg$/i.test(src) ? ' class="sketch"' : "";
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"${sketch} loading="lazy" decoding="async" />`;
}

function renderInline(text: string) {
  // Code, images and links are swapped for tokens first, so the emphasis rules
  // and the HTML escaping below never touch their contents.
  const tokens: string[] = [];
  const stash = (html: string) => `@@T${tokens.push(html) - 1}@@`;

  const tokenized = text
    .replace(INLINE_CODE, (_match, code: string) =>
      stash(`<code>${escapeHtml(code)}</code>`),
    )
    .replace(IMAGES, (_match, alt: string, src: string) =>
      stash(renderImage(src, alt)),
    )
    .replace(LINKS, (_match, label: string, url: string) =>
      stash(`<a href="${escapeHtml(url)}">${escapeHtml(label)}</a>`),
    );

  return escapeHtml(tokenized)
    .replace(BOLD, "<strong>$1</strong>")
    .replace(ITALIC_STAR, "<em>$1</em>")
    .replace(ITALIC_UNDERSCORE, "<em>$1</em>")
    .replace(/@@T(\d+)@@/g, (_match, index: string) => tokens[Number(index)]);
}

/** A paragraph as it should be read aloud: same rules as `renderInline`, no markup. */
function inlineToPlainText(text: string) {
  const codes: string[] = [];

  return text
    .replace(INLINE_CODE, (_match, code: string) => `@@T${codes.push(code) - 1}@@`)
    .replace(IMAGES, "")
    .replace(LINKS, "$1")
    .replace(BOLD, "$1")
    .replace(ITALIC_STAR, "$1")
    .replace(ITALIC_UNDERSCORE, "$1")
    .replace(/@@T(\d+)@@/g, (_match, index: string) => codes[Number(index)])
    .replace(/\s+/g, " ")
    .trim();
}

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let quote: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let code: { lang: string; lines: string[] } | null = null;

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    const text = paragraph.join(" ");
    const image = text.match(IMAGE_ONLY);
    blocks.push(
      image
        ? { type: "figure", alt: image[1], src: image[2], caption: image[3] }
        : { type: "paragraph", text },
    );
    paragraph = [];
  };

  const flushList = () => {
    if (list) blocks.push({ type: "list", ...list });
    list = null;
  };

  const flushQuote = () => {
    if (quote.length === 0) return;
    blocks.push({ type: "blockquote", blocks: parseBlocks(quote.join("\n")) });
    quote = [];
  };

  const flushAll = () => {
    flushParagraph();
    flushList();
    flushQuote();
  };

  const pushCode = ({ lang, lines: codeLines }: { lang: string; lines: string[] }) =>
    blocks.push({ type: "code", lang, code: codeLines.join("\n") });

  for (const line of lines) {
    if (line.startsWith("```")) {
      if (code) {
        pushCode(code);
        code = null;
      } else {
        flushAll();
        code = { lang: line.slice(3).trim(), lines: [] };
      }
      continue;
    }

    if (code) {
      code.lines.push(line);
      continue;
    }

    if (/^\s*>/.test(line)) {
      flushParagraph();
      flushList();
      quote.push(line.replace(/^\s*>\s?/, ""));
      continue;
    }

    if (line.trim() === "") {
      flushAll();
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flushAll();
      blocks.push({ type: "heading", level: heading[1].length, text: heading[2] });
      continue;
    }

    const item = line.match(/^(?:([-*+])|\d+\.)\s+(.*)$/);
    if (item) {
      const ordered = item[1] === undefined;
      flushParagraph();
      flushQuote();
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push(item[2]);
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      flushAll();
      blocks.push({ type: "hr" });
      continue;
    }

    paragraph.push(line.trim());
  }

  flushAll();
  // An unclosed fence still renders what was typed.
  if (code && code.lines.length > 0) pushCode(code);

  return blocks;
}

/**
 * The post's top-level blocks. A leading `# Title` is dropped: the page renders
 * the title from the front matter.
 */
function parsePost(markdown: string): Block[] {
  const blocks = parseBlocks(markdown);
  const [first] = blocks;
  return first?.type === "heading" && first.level === 1 ? blocks.slice(1) : blocks;
}

function renderBlocks(blocks: Block[], topLevel: boolean): string {
  let paragraphIndex = 0;

  return blocks
    .map((block) => {
      switch (block.type) {
        case "paragraph": {
          // Only top-level paragraphs are numbered: they are what gets narrated.
          const index = topLevel ? ` data-p="${paragraphIndex++}"` : "";
          return `<p${index}>${renderInline(block.text)}</p>`;
        }
        case "figure": {
          const caption = block.caption
            ? `<figcaption>${renderInline(block.caption)}</figcaption>`
            : "";
          return `<figure>${renderImage(block.src, block.alt)}${caption}</figure>`;
        }
        case "heading":
          return `<h${block.level}>${renderInline(block.text)}</h${block.level}>`;
        case "list": {
          const tag = block.ordered ? "ol" : "ul";
          const items = block.items
            .map((item) => `<li>${renderInline(item)}</li>`)
            .join("");
          return `<${tag}>${items}</${tag}>`;
        }
        case "blockquote":
          return `<blockquote>${renderBlocks(block.blocks, false)}</blockquote>`;
        case "code": {
          const lang = block.lang
            ? ` class="language-${escapeHtml(block.lang)}"`
            : "";
          return `<pre><code${lang}>${escapeHtml(block.code)}</code></pre>`;
        }
        case "hr":
          return "<hr />";
      }
    })
    .join("\n");
}

export function markdownToHtml(markdown: string) {
  return renderBlocks(parsePost(markdown), true);
}

/**
 * The post's top-level paragraphs as plain text, in document order. Index `i`
 * here is the `<p data-p="i">` that `markdownToHtml` renders, which is what
 * keeps a narration's timings attached to the right paragraph.
 */
export function getNarrationParagraphs(markdown: string): string[] {
  return parsePost(markdown).flatMap((block) =>
    block.type === "paragraph" ? [inlineToPlainText(block.text)] : [],
  );
}
