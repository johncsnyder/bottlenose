import { assertEquals, assertThrows } from "@std/assert";
import {
  type Backup,
  BackupError,
  parseBackup,
  SCHEMA,
  toBackupXml,
} from "./backup.ts";

const BACKUP: Backup = {
  schema: SCHEMA,
  app: "0.1.5",
  created: new Date(Date.UTC(2026, 11, 1, 10)),
  settings: { theme: "dark", speed: 1.5 },
  shows: [
    {
      id: "itunes:1",
      name: 'Tom & Jerry\'s "Hour"',
      feedUrl: "https://example.com/feed?a=1&b=2",
      category: "Comedy",
      author: "T & J",
      artworkUrl: "https://example.com/600.jpg",
      artworkUrlSmall: "https://example.com/100.jpg",
      notify: true,
      episodes: [
        {
          id: "guid <1>",
          title: "Line one\nLine two",
          inbox: true,
          added: new Date("2026-12-01T09:00:00.000Z"),
          archived: false,
          favorite: false,
          progress: 0,
          queue: 2,
          player: false,
        },
        {
          id: "https://example.com/ep/2",
          title: undefined,
          inbox: false,
          added: undefined,
          archived: true,
          favorite: true,
          progress: 0.4217,
          queue: undefined,
          player: true,
        },
      ],
    },
    {
      id: "feed:https://example.org/rss",
      name: "No episodes yet",
      feedUrl: "https://example.org/rss",
      category: undefined,
      author: undefined,
      artworkUrl: undefined,
      artworkUrlSmall: undefined,
      notify: false,
      episodes: [],
    },
  ],
};

Deno.test("a backup reads back as it was written", () => {
  const xml = toBackupXml(BACKUP);
  assertEquals(parseBackup(xml), BACKUP);
  assertEquals(
    xml.split("\n")[1],
    '<bottlenose-backup schema="1" app="0.1.5" created="2026-12-01T10:00:00.000Z">',
  );
});

Deno.test("parseBackup skips what it doesn't know", () => {
  const xml =
    `<bottlenose-backup schema="1" app="9.9.9" created="nonsense" later="x">
    <something-new a="b"><episode id="stray" /></something-new>
    <settings theme="light" speed="fast" volume="11" />
    <show id="s" feedUrl="https://example.com/f" stars="5">
      <episode id="e" progress="7" mood="good" queue="soon" />
      <episode title="no id" />
    </show>
    <show name="No id or feed"><episode id="lost" /></show>
    <episode id="outside a show" />
  </bottlenose-backup>`;
  const backup = parseBackup(xml);
  assertEquals(backup.app, "9.9.9");
  assertEquals(backup.created, new Date(0));
  assertEquals(backup.settings, { theme: "light", speed: undefined });
  assertEquals(backup.shows.map((s) => [s.id, s.name]), [
    ["s", "https://example.com/f"],
  ]);
  assertEquals(
    backup.shows[0].episodes.map((e) => [e.id, e.progress, e.queue, e.player]),
    [["e", 1, undefined, false]],
  );
});

Deno.test("parseBackup refuses other files, and newer layouts", () => {
  assertThrows(() => parseBackup("<opml><body /></opml>"), BackupError);
  assertThrows(() => parseBackup("hello"), BackupError);
  assertThrows(
    () => parseBackup('<bottlenose-backup schema="x"></bottlenose-backup>'),
    BackupError,
  );
  assertThrows(
    () =>
      parseBackup(
        `<bottlenose-backup schema="${SCHEMA + 1}"></bottlenose-backup>`,
      ),
    BackupError,
    "newer version",
  );
});
