import { getAllThoughts } from "@/lib/thoughts";

// Posts only change with a deploy, so the feed is built once.
export const dynamic = "force-static";

const SITE_URL = "https://pedrobarretto.com.br";

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** RSS 2.0 feed of every published post, newest first. */
export function GET() {
  const items = getAllThoughts()
    .map((thought) => {
      const url = `${SITE_URL}/thoughts/${thought.slug}`;
      return `    <item>
      <title>${escapeXml(thought.title)}</title>
      <link>${url}</link>
      <guid>${url}</guid>
      <pubDate>${new Date(thought.date).toUTCString()}</pubDate>
      <description>${escapeXml(thought.description)}</description>
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Pedro Barretto — Writing</title>
    <link>${SITE_URL}/thoughts</link>
    <description>Notes on software, product, and whatever I am building.</description>
    <language>en</language>
    <atom:link href="${SITE_URL}/thoughts/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
