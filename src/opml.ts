/**
 * OPML, the file podcast apps use to hand a list of subscriptions to one
 * another: an outline whose entries each carry a feed's address.
 *
 *   <opml version="2.0">
 *     <head><title>…</title></head>
 *     <body>
 *       <outline type="rss" text="A show" xmlUrl="https://…/feed.xml" />
 *     </body>
 *   </opml>
 *
 * Apps differ in the details: some put the feeds inside a group outline,
 * some leave out `type`, some write `title` and some `text`. Reading takes
 * any outline with an `xmlUrl`, wherever it is.
 */

/** One feed in an OPML file. */
export interface OpmlFeed {
  /** The show's name, if the file gives one. */
  name?: string;
  feedUrl: string;
  /** The show's web page. */
  link?: string;
}

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};
const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => ESCAPES[c]);

function unescape(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, name: string) => {
    if (name[0] !== "#") return NAMED[name.toLowerCase()] ?? whole;
    const code = name[1].toLowerCase() === "x"
      ? parseInt(name.slice(2), 16)
      : parseInt(name.slice(1), 10);
    return Number.isFinite(code) && code > 0 && code <= 0x10ffff
      ? String.fromCodePoint(code)
      : whole;
  });
}

/** The feeds as an OPML file, as written at `now`. */
export function toOpml(feeds: readonly OpmlFeed[], now = new Date()): string {
  const outlines = feeds.map((f) => {
    const name = escape(f.name ?? f.feedUrl);
    const link = f.link ? ` htmlUrl="${escape(f.link)}"` : "";
    return `    <outline type="rss" text="${name}" title="${name}" xmlUrl="${
      escape(f.feedUrl)
    }"${link} />`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<opml version="2.0">',
    "  <head>",
    "    <title>Bottlenose subscriptions</title>",
    `    <dateCreated>${now.toUTCString()}</dateCreated>`,
    "  </head>",
    "  <body>",
    ...outlines,
    "  </body>",
    "</opml>",
    "",
  ].join("\n");
}

/** An address a feed can be fetched from. */
function feedAddress(value: string | undefined): string | undefined {
  const text = value?.trim();
  if (!text) return undefined;
  try {
    const url = new URL(text);
    return /^https?:$/.test(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The feeds in an OPML file, in its order and each address once. Throws if
 * the text isn't OPML at all.
 */
export function parseOpml(text: string): OpmlFeed[] {
  if (!/<opml[\s>]/i.test(text)) throw new Error("Not an OPML file");
  const feeds = new Map<string, OpmlFeed>();
  // Comments can hold outlines that were meant to be left out.
  const body = text.replace(/<!--[\s\S]*?-->/g, "");
  for (
    const [, tag] of body.matchAll(/<outline\b((?:"[^"]*"|'[^']*'|[^>])*)>/gi)
  ) {
    const attrs = new Map<string, string>();
    for (
      const [, name, double, single] of tag.matchAll(
        /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
      )
    ) {
      attrs.set(name.toLowerCase(), unescape(double ?? single ?? ""));
    }
    const feedUrl = feedAddress(attrs.get("xmlurl"));
    if (!feedUrl || feeds.has(feedUrl)) continue;
    const name = (attrs.get("text") || attrs.get("title"))?.trim();
    feeds.set(feedUrl, {
      name: name || undefined,
      feedUrl,
      link: feedAddress(attrs.get("htmlurl")),
    });
  }
  return [...feeds.values()];
}
