import { describe, expect, it } from "vitest";
import { getNarrationParagraphs, markdownToHtml } from "./markdown";

describe("markdownToHtml", () => {
  it("turns an image-only paragraph into a figure, with the title as caption", () => {
    const html = markdownToHtml('![A cat](/cat.jpg "Sleeping, *again*")');

    expect(html).toBe(
      '<figure><img src="/cat.jpg" alt="A cat" loading="lazy" decoding="async" />' +
        "<figcaption>Sleeping, <em>again</em></figcaption></figure>",
    );
  });

  it("leaves an image inside a sentence inline, with no figure", () => {
    const html = markdownToHtml("Look: ![A cat](/cat.jpg) there.");

    expect(html).not.toContain("<figure>");
    expect(html).toContain('<p data-p="0">Look: <img src="/cat.jpg"');
  });

  it("marks svg images as sketches", () => {
    expect(markdownToHtml("![Flow](/flow.svg)")).toContain('class="sketch"');
    expect(markdownToHtml("![Photo](/photo.jpg)")).not.toContain("sketch");
  });

  it("numbers top-level paragraphs only", () => {
    const html = markdownToHtml(
      ["First.", "", "> Quoted.", "", "![Art](/a.jpg)", "", "- item", "", "Second."].join("\n"),
    );

    expect(html).toContain('<p data-p="0">First.</p>');
    expect(html).toContain("<blockquote><p>Quoted.</p></blockquote>");
    expect(html).toContain('<p data-p="1">Second.</p>');
    expect(html.match(/data-p=/g)).toHaveLength(2);
  });

  it("drops a leading h1 but keeps later ones", () => {
    const html = markdownToHtml("# Title\n\nBody.\n\n# Another");

    expect(html).toBe('<p data-p="0">Body.</p>\n<h1>Another</h1>');
  });
});

describe("getNarrationParagraphs", () => {
  it("returns the numbered paragraphs as plain text, in the same order", () => {
    const markdown = [
      "# Title",
      "",
      "Set `HISTORY_SIZE` to **five**, see [the *docs*](https://example.com).",
      "",
      "## A heading",
      "",
      '![Flow](/flow.svg "Not read aloud")',
      "",
      "> Not read aloud either.",
      "",
      "Second one,",
      "on two lines.",
    ].join("\n");

    const paragraphs = getNarrationParagraphs(markdown);

    expect(paragraphs).toEqual([
      "Set HISTORY_SIZE to five, see the docs.",
      "Second one, on two lines.",
    ]);
    expect(markdownToHtml(markdown).match(/data-p="\d+"/g)).toEqual(
      paragraphs.map((_, index) => `data-p="${index}"`),
    );
  });
});
