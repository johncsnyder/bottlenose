/**
 * Just enough XML for the files the app reads and writes (OPML, backups),
 * which keep everything in attributes: escaping, and a walk over a
 * document's tags. Pure text, so it works (and is tested) outside a browser.
 */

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

/** `text` made safe to put in an attribute, or between tags. */
export const escapeXml = (text: string) =>
  // Line breaks and tabs too: in an attribute, a reader would make them spaces.
  text.replace(/[&<>"']/g, (c) => ESCAPES[c])
    .replace(/[\n\r\t]/g, (c) => `&#${c.charCodeAt(0)};`);

export function unescapeXml(text: string): string {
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

/** ` name="value"` for each attribute that has a value, in order. */
export function attributes(
  values: Record<string, string | number | boolean | undefined>,
): string {
  return Object.entries(values)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([name, v]) => ` ${name}="${escapeXml(String(v))}"`)
    .join("");
}

export interface Tag {
  name: string;
  /** Its attributes, by name as written. */
  attrs: Map<string, string>;
  /** An opening tag, a closing one, or one that is both (`<a />`). */
  kind: "open" | "close" | "empty";
}

/** A document's tags in order. Comments, and the text between tags, are skipped. */
export function* tags(text: string): Generator<Tag> {
  // Comments can hold tags that were meant to be left out.
  const body = text.replace(/<!--[\s\S]*?-->/g, "");
  const tag = /<(\/?)([A-Za-z_][\w:.-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;
  for (const [, closing, name, inside, empty] of body.matchAll(tag)) {
    const attrs = new Map<string, string>();
    for (
      const [, key, double, single] of inside.matchAll(
        /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
      )
    ) {
      attrs.set(key, unescapeXml(double ?? single ?? ""));
    }
    yield { name, attrs, kind: closing ? "close" : empty ? "empty" : "open" };
  }
}
