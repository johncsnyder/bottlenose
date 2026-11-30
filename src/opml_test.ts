import { assertEquals, assertThrows } from "@std/assert";
import { parseOpml, toOpml } from "./opml.ts";

Deno.test("toOpml writes what parseOpml reads back", () => {
  const feeds = [
    {
      name: 'Tom & Jerry\'s "Hour" <live>',
      feedUrl: "https://example.com/feed?a=1&b=2",
      link: "https://example.com/",
    },
    { name: "Plain", feedUrl: "https://example.org/rss" },
  ];
  const xml = toOpml(feeds, new Date(Date.UTC(2026, 10, 30, 12)));
  assertEquals(parseOpml(xml), [
    { ...feeds[0] },
    { ...feeds[1], link: undefined },
  ]);
  assertEquals(xml.includes('<opml version="2.0">'), true);
  assertEquals(
    xml.includes("<dateCreated>Mon, 30 Nov 2026 12:00:00 GMT</dateCreated>"),
    true,
  );
});

Deno.test("parseOpml reads other apps' files", () => {
  const xml = `<?xml version='1.0' encoding='UTF-8' standalone='no' ?>
<opml version="1.0">
  <head><title>Pocket Casts Feeds</title></head>
  <body>
    <outline text="feeds">
      <outline type="rss" text="One &amp; Only" xmlUrl="https://a.example/one" />
      <outline title='Titled' xmlUrl='http://b.example/two'/>
      <!-- <outline text="Hidden" xmlUrl="https://c.example/hidden" /> -->
      <outline text="Again" xmlUrl="https://a.example/one" />
      <outline text="No feed" htmlUrl="https://d.example/" />
      <outline text="Not the web" xmlUrl="ftp://e.example/feed" />
      <outline type="rss" text="Caf&#233; &#x1F42C; a > b" xmlUrl=" https://f.example/feed "></outline>
    </outline>
  </body>
</opml>`;
  assertEquals(parseOpml(xml), [
    { name: "One & Only", feedUrl: "https://a.example/one", link: undefined },
    { name: "Titled", feedUrl: "http://b.example/two", link: undefined },
    {
      name: "Café 🐬 a > b",
      feedUrl: "https://f.example/feed",
      link: undefined,
    },
  ]);
});

Deno.test("parseOpml refuses what isn't OPML", () => {
  assertThrows(() => parseOpml("<rss><channel /></rss>"));
  assertThrows(() => parseOpml("just some text"));
  assertEquals(parseOpml("<opml><body></body></opml>"), []);
});
