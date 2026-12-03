import { assertEquals } from "@std/assert";
import type { Episode } from "./episodes.ts";
import {
  episodeLink,
  episodeShareText,
  LINK_BASE,
  parseEpisodeLink,
} from "./share_link.ts";
import type { Show } from "./shows.ts";

const art = { bg: "#000", fg: "#fff", mono: "T" };
const DAILY: Show = {
  id: "itunes:1200361736",
  name: "The Daily",
  category: "News",
  feedUrl: "https://feeds.example.com/the-daily",
  art,
};
const IMPORTED: Show = {
  id: "feed:https://example.org/rss?show=1&x=2",
  name: "Tom & Jerry's Hour",
  category: "Podcast",
  feedUrl: "https://example.org/rss?show=1&x=2",
  art,
};
const episode = (show: Show, guid: string, more: Partial<Episode> = {}) => ({
  id: `${show.id}|${guid}`,
  showId: show.id,
  title: "An episode",
  minutes: 30,
  sizeMB: 20,
  publishedAt: new Date(0),
  progress: 0,
  ...more,
});

Deno.test("a directory show's episode link carries its id and the episode's", () => {
  const link = episodeLink(episode(DAILY, "abc-123"), DAILY)!;
  assertEquals(link, `${LINK_BASE}?s=1200361736&e=abc-123`);
  assertEquals(parseEpisodeLink(link), {
    show: { itunesId: "1200361736" },
    guid: "abc-123",
  });
});

Deno.test("a show the directory doesn't have is linked by its feed and name", () => {
  // The episode's id in the feed may itself be an address, "|" and all.
  const guid = "https://example.org/e?id=7&a=b|c";
  const link = episodeLink(episode(IMPORTED, guid), IMPORTED)!;
  assertEquals(parseEpisodeLink(link), {
    show: { feedUrl: IMPORTED.feedUrl!, name: IMPORTED.name },
    guid,
  });
});

Deno.test("the link reads the same as the web app is handed it", () => {
  const link = episodeLink(episode(DAILY, "a b&c"), DAILY)!;
  const handed = "https://johncsnyder.github.io/bottlenose/#episode" +
    new URL(link).search;
  assertEquals(parseEpisodeLink(handed), parseEpisodeLink(link));
  // And wherever the web app is served from (a development server).
  assertEquals(
    parseEpisodeLink("http://localhost:8000/#episode" + new URL(link).search),
    parseEpisodeLink(link),
  );
});

Deno.test("other addresses aren't episode links", () => {
  for (
    const url of [
      "not a url",
      "https://johncsnyder.github.io/bottlenose/",
      "https://johncsnyder.github.io/bottlenose/episode/",
      "https://johncsnyder.github.io/bottlenose/episode/?s=12",
      "https://johncsnyder.github.io/bottlenose/episode/?s=abc&e=1",
      "https://johncsnyder.github.io/bottlenose/episode/?f=javascript:1&e=1",
      "https://example.com/bottlenose/episode/?s=12&e=1",
      "https://johncsnyder.github.io/other/episode/?s=12&e=1",
    ]
  ) assertEquals(parseEpisodeLink(url), undefined, url);
});

Deno.test("a sample episode, which has no feed, has no link", () => {
  const sample: Show = { id: "s1", name: "Sample", category: "News", art };
  assertEquals(episodeLink(episode(sample, "1"), sample), undefined);
});

Deno.test("sharing sends the show and title, then the links there are", () => {
  const e = episode(DAILY, "abc", {
    title: "The news",
    link: "https://example.com/the-news",
    audioUrl: "https://example.com/the-news.mp3",
  });
  assertEquals(
    episodeShareText(e, DAILY),
    "The Daily: The news\n\n" +
      "Episode webpage: https://example.com/the-news\n\n" +
      `Listen in Bottlenose: ${LINK_BASE}?s=1200361736&e=abc`,
  );
  const sample: Show = { id: "s1", name: "Sample", category: "News", art };
  assertEquals(
    episodeShareText(episode(sample, "1", { title: "Made up" }), sample),
    "Sample: Made up",
  );
  assertEquals(
    episodeShareText(
      episode(sample, "1", { title: "Made up", audioUrl: "https://a/b.mp3" }),
      sample,
    ),
    "Sample: Made up\n\nMedia file: https://a/b.mp3",
  );
});
