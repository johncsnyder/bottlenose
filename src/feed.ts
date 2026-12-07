/**
 * Loads a show's RSS feed for its description and episodes. In a browser,
 * most podcast hosts (Simplecast, Megaphone, Art19, Libsyn, Buzzsprout,
 * Transistor…) send `Access-Control-Allow-Origin: *`; feeds from hosts that
 * don't (e.g. Anchor) fail there, but load in the Android app (see net.ts).
 */
import {
  type Episode,
  linkify,
  type NoteBlock,
  notesFromText,
  type NoteSpan,
} from "./episodes.ts";
import { type FeedCheck, fetchFeed } from "./net.ts";
import * as store from "./store.ts";

export interface Feed {
  description?: string;
  /** The description with its formatting, as an episode's notes have. */
  descriptionNotes?: NoteBlock[];
  author?: string;
  /** The show's cover, as its feed has it. */
  image?: string;
  episodes: Episode[];
  /**
   * The host says the feed is as it was when the episodes already held were
   * read from it: `episodes` are those, and nothing needs doing with them.
   */
  unchanged?: boolean;
  /** What the host said about this version of the feed (see `keepCheck`). */
  check?: FeedCheck;
}

/**
 * Raised when a change to `parseFeed` means feeds should be read again even
 * if their hosts say they haven't changed.
 */
const PARSER = 1;

/**
 * Kept with a show's episodes on the device: what its host said about the
 * feed they were read from, and what else that feed said. With it, a refresh
 * can ask the host only whether the feed has changed, and skip fetching and
 * parsing it if not.
 */
interface KeptCheck extends FeedCheck {
  parser: number;
  description?: string;
  descriptionNotes?: NoteBlock[];
  author?: string;
}

const checkKey = (showId: string) => `feedCheck:${showId}`;

/**
 * Remembers what `feed`'s host said about it, for the next refresh. Call it
 * when (and only when) the feed's episodes are kept on the device.
 */
export function keepCheck(showId: string, feed: Feed): void {
  const { check, description, descriptionNotes, author } = feed;
  if (feed.unchanged) return;
  if (!check?.etag && !check?.lastModified) return dropCheck(showId);
  const kept: KeptCheck = {
    ...check,
    parser: PARSER,
    description,
    descriptionNotes,
    author,
  };
  void store.set(checkKey(showId), kept);
}

/** Forgets it: the show's episodes are no longer kept. */
export function dropCheck(showId: string): void {
  void store.del(checkKey(showId));
}

/** What's kept about the feed the episodes held (`known`) were read from. */
async function keptCheck(
  showId: string,
  known: LoadOptions["known"],
): Promise<KeptCheck | undefined> {
  if (!known?.()?.length) return undefined;
  const kept = await store.get<KeptCheck>(checkKey(showId)).catch(() =>
    undefined
  );
  return kept?.parser === PARSER ? kept : undefined;
}

/** Fetches a feed and parses it, unless it's the one already held. */
async function fetchAndParse(
  feedUrl: string,
  showId: string,
  known: LoadOptions["known"],
): Promise<Feed> {
  const kept = await keptCheck(showId, known);
  let res = await fetchFeed(feedUrl, kept);
  if (res.unchanged) {
    const held = known?.();
    if (kept && held?.length) {
      const { description, descriptionNotes, author } = kept;
      return {
        description,
        descriptionNotes,
        author,
        episodes: [...held],
        unchanged: true,
      };
    }
    // The episodes have gone meanwhile (unsubscribed): the feed is needed.
    res = await fetchFeed(feedUrl);
    if (res.unchanged) throw new Error("No feed");
  }
  const { text, check } = res;
  return inTurn(() => ({ ...parseFeed(text, showId, known?.()), check }));
}

const cache = new Map<string, Promise<Feed>>();

/** Episode summaries are cut to this length (lists show two lines). */
const BLURB_CHARS = 300;
/** Show notes are cut to this length (they're kept for every episode). */
const NOTES_CHARS = 8000;

/**
 * Parsing a big feed holds the app up for a moment, so feeds are parsed one
 * at a time however many arrive together, with a pause between them for the
 * screen to be redrawn. What the caller does with a feed once it's parsed
 * (`then`) takes a turn as well.
 */
let turn: Promise<unknown> = Promise.resolve();
function inTurn<T>(work: () => T): Promise<T> {
  const done = turn
    .then(() => new Promise((next) => setTimeout(next)))
    .then(work);
  turn = done.catch(() => {});
  return done;
}

export interface LoadOptions {
  /** Skip this session's copy, to get the latest. */
  fresh?: boolean;
  /**
   * The show's episodes as already held, asked for when the feed is parsed
   * (see `parseFeed`).
   */
  known?: () => readonly Episode[] | undefined;
  /** Done with the feed once it's parsed, in a turn of its own. */
  then?: (feed: Feed) => void;
}

/**
 * Fetches and parses a feed. Repeat calls share one request per session,
 * unless `fresh` asks for the latest. If the host says the feed hasn't
 * changed since the episodes already held (`known`) were read from it, it
 * isn't fetched or parsed again (see `Feed.unchanged`).
 */
export function loadFeed(
  feedUrl: string,
  showId: string,
  { fresh = false, known, then }: LoadOptions = {},
): Promise<Feed> {
  let p = fresh ? undefined : cache.get(feedUrl);
  if (!p) {
    p = fetchAndParse(feedUrl, showId, known);
    // Let a later visit retry after a failure.
    p.catch(() => cache.delete(feedUrl));
    cache.set(feedUrl, p);
  }
  if (!then) return p;
  // A turn of its own, once the feed is parsed.
  return p.then((feed) =>
    inTurn(() => {
      then(feed);
      return feed;
    })
  );
}

/**
 * Parses RSS 2.0 (with iTunes tags) into a Feed. Browser only (DOMParser).
 *
 * Turning each episode's summary and notes from HTML is most of the work,
 * and a feed lists every episode a show has made. So an episode in `known`
 * (the show's episodes as already held) keeps the summary and notes it has,
 * and only the episodes that are new are worked out. (An episode whose notes
 * are changed after it comes out keeps its first ones.)
 */
export function parseFeed(
  xml: string,
  showId: string,
  known?: readonly Episode[],
): Feed {
  // Plain-text notes are from an older save: those are made again.
  const held = new Map(
    (known ?? []).filter((e) => typeof e.notes !== "string")
      .map((e) => [e.id, e]),
  );
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const channel = doc.querySelector("channel");
  if (!channel) throw new Error("Not an RSS feed");
  const text = (el: Element, tag: string) =>
    childText(el, tag)?.trim() || undefined;

  /** An episode's summary and notes, from the feed's HTML. */
  const describe = (item: Element): Pick<Episode, "blurb" | "notes"> => {
    const summary = text(item, "itunes:summary") ?? text(item, "description") ??
      text(item, "content:encoded");
    // The fullest version of the notes is usually content:encoded.
    const notes = text(item, "content:encoded") ?? text(item, "description") ??
      text(item, "itunes:summary");
    return {
      blurb: summary && htmlToText(summary).slice(0, BLURB_CHARS),
      notes: notes ? htmlToNotes(notes, NOTES_CHARS) : undefined,
    };
  };

  const episodes: Episode[] = [];
  for (const item of [...channel.getElementsByTagName("item")]) {
    const title = text(item, "title");
    const enclosure = item.getElementsByTagName("enclosure")[0];
    const audioUrl = enclosure?.getAttribute("url") ?? undefined;
    if (!title || !audioUrl) continue;
    const guid = text(item, "guid") ?? audioUrl;
    const id = `${showId}|${guid}`;
    const pub = new Date(text(item, "pubDate") ?? "");
    const bytes = Number(enclosure.getAttribute("length")) || 0;
    const words = held.get(id) ?? describe(item);
    const whole = (tag: string) => {
      const n = Number(text(item, tag));
      return Number.isInteger(n) && n > 0 ? n : undefined;
    };
    const seconds = parseDuration(text(item, "itunes:duration"));
    episodes.push({
      id,
      showId,
      title,
      blurb: words.blurb,
      notes: words.notes,
      season: whole("itunes:season"),
      number: whole("itunes:episode"),
      minutes: Math.max(1, Math.round(seconds / 60)),
      seconds: seconds || undefined,
      sizeMB: Math.round(bytes / 1e6),
      publishedAt: isNaN(pub.getTime()) ? new Date(0) : pub,
      progress: 0,
      audioUrl,
      link: webLink(text(item, "link")),
      transcriptUrl: jsonTranscript(item),
    });
  }

  const description = text(channel, "description") ??
    text(channel, "itunes:summary");
  return {
    description: description && htmlToText(description),
    descriptionNotes: description
      ? htmlToNotes(description, NOTES_CHARS)
      : undefined,
    author: text(channel, "itunes:author"),
    image: channelImage(channel),
    episodes,
  };
}

/** The channel's cover: its itunes:image, or the plain RSS one. */
function channelImage(channel: Element): string | undefined {
  for (const child of channel.children) {
    if (child.tagName === "itunes:image") {
      const href = child.getAttribute("href")?.trim();
      if (href) return href;
    }
  }
  for (const child of channel.children) {
    if (child.tagName === "image") {
      return childText(child, "url")?.trim() || undefined;
    }
  }
  return undefined;
}

/** Text of `el`'s first direct child named `tag` (not nested items'). */
function childText(el: Element, tag: string): string | undefined {
  for (const child of el.children) {
    if (child.tagName === tag) return child.textContent ?? undefined;
  }
  return undefined;
}

/** Plain text from an HTML fragment (show notes often contain markup). */
function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
}

const BLOCK_TAGS = new Set([
  "P",
  "DIV",
  "SECTION",
  "ARTICLE",
  "BLOCKQUOTE",
  "PRE",
  "TABLE",
  "TR",
  "LI",
  "DL",
  "DT",
  "DD",
  "FIGURE",
]);
const HEADING_TAGS = new Set(["H1", "H2", "H3", "H4", "H5", "H6"]);
const SKIPPED_TAGS = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "IMG"]);

/** A feed item's `<link>`, if it's a web address. */
function webLink(link: string | undefined): string | undefined {
  return link && /^https?:\/\//i.test(link) ? link : undefined;
}

/** A link's address if it's safe to follow (web or email), else undefined. */
function safeHref(href: string | null): string | undefined {
  const url = href?.trim();
  return url && /^(https?:|mailto:)/i.test(url) ? url : undefined;
}

/**
 * Show notes from a feed's HTML (or plain text), as blocks of styled text.
 * Only the structure is kept: paragraphs, headings, lists, bold, italics,
 * line breaks and links. No markup from the feed reaches the page.
 */
function htmlToNotes(html: string, maxChars: number): NoteBlock[] {
  // Plain text (no tags): its blank lines and bullets are the formatting.
  if (!/<[a-z!/]/i.test(html)) return notesFromText(html.slice(0, maxChars));

  const doc = new DOMParser().parseFromString(html, "text/html");
  const blocks: NoteBlock[] = [];
  let spans: NoteSpan[] = [];
  let budget = maxChars;

  const add = (text: string, style: Omit<NoteSpan, "text">) => {
    if (!text || budget <= 0) return;
    text = text.slice(0, budget);
    budget -= text.length;
    const pieces = style.href ? [{ ...style, text }] : linkify(text, style);
    for (const piece of pieces) {
      const last = spans.at(-1);
      const same = last && last.bold === piece.bold &&
        last.italic === piece.italic && last.href === piece.href;
      if (same) last.text += piece.text;
      else spans.push(piece);
    }
  };
  /** Ends the block being collected, trimming the space around it. */
  const take = (): NoteSpan[] => {
    const taken = spans;
    spans = [];
    if (taken.length) {
      taken[0].text = taken[0].text.replace(/^\s+/, "");
      const end = taken.at(-1)!;
      end.text = end.text.replace(/\s+$/, "");
    }
    return taken.filter((s) => s.text);
  };
  const flush = (type: "p" | "heading" = "p") => {
    const taken = take();
    if (taken.length) blocks.push({ type, spans: taken });
  };

  const walk = (node: Node, style: Omit<NoteSpan, "text">) => {
    if (node.nodeType === Node.TEXT_NODE) {
      let text = (node.textContent ?? "").replace(/\s+/g, " ");
      // Collapse the space where two runs of whitespace meet.
      if (/[\s]$/.test(spans.at(-1)?.text ?? " ")) {
        text = text.replace(/^ /, "");
      }
      return add(text, style);
    }
    if (!(node instanceof Element) || SKIPPED_TAGS.has(node.tagName)) return;
    const tag = node.tagName;
    const children = (s = style) => node.childNodes.forEach((c) => walk(c, s));
    if (tag === "BR") return add("\n", style);
    if (tag === "UL" || tag === "OL") {
      flush();
      const items: NoteSpan[][] = [];
      for (const li of node.querySelectorAll("li")) {
        // Nested lists are flattened: each item keeps only its own text.
        li.childNodes.forEach((c) => {
          if (!(c instanceof Element && /^(UL|OL)$/.test(c.tagName))) {
            walk(c, style);
          }
        });
        const item = take();
        if (item.length) items.push(item);
      }
      if (items.length) {
        blocks.push({ type: tag === "UL" ? "ul" : "ol", items });
      }
      return;
    }
    if (HEADING_TAGS.has(tag)) {
      flush();
      children();
      return flush("heading");
    }
    if (BLOCK_TAGS.has(tag)) {
      flush();
      children();
      return flush();
    }
    if (tag === "A") {
      return children({ ...style, href: safeHref(node.getAttribute("href")) });
    }
    if (tag === "B" || tag === "STRONG") {
      return children({ ...style, bold: true });
    }
    if (tag === "I" || tag === "EM") {
      return children({ ...style, italic: true });
    }
    children();
  };
  doc.body.childNodes.forEach((c) => walk(c, {}));
  flush();
  return blocks;
}

/**
 * The address of an episode's transcript in the one form the app reads,
 * JSON, from its `podcast:transcript` tags (a feed may give several forms).
 */
function jsonTranscript(item: Element): string | undefined {
  for (const tag of [...item.getElementsByTagName("podcast:transcript")]) {
    const url = tag.getAttribute("url")?.trim();
    if (
      url && /^https?:\/\//i.test(url) &&
      tag.getAttribute("type")?.trim().toLowerCase() === "application/json"
    ) {
      return url;
    }
  }
  return undefined;
}

/** `itunes:duration` in seconds: "3600", "62:05", "1:02:05". 0 if unknown. */
export function parseDuration(value: string | undefined): number {
  if (!value) return 0;
  const parts = value.trim().split(":").map(Number);
  if (parts.some(isNaN)) return 0;
  return parts.reduce((total, n) => total * 60 + n, 0);
}
