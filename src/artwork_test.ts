import { assertEquals } from "@std/assert";
import { type ArtStatus, settleArtwork } from "./artwork.ts";
import type { Show } from "./shows.ts";

const show = (id: string, artworkUrlSmall?: string): Show => ({
  id,
  name: id,
  category: "News",
  artworkUrl: artworkUrlSmall && `big-${artworkUrlSmall}`,
  artworkUrlSmall,
  art: { bg: "#000", fg: "#fff", mono: "X" },
});

Deno.test("settleArtwork waits for covers that are still loading", () => {
  const shows = [
    show("none"),
    show("loading", "a.jpg"),
    show("loaded", "b.jpg"),
    show("failed", "c.jpg"),
    show("slow", "d.jpg"),
  ];
  const status = new Map<string, ArtStatus>([
    ["b.jpg", "loaded"],
    ["c.jpg", "failed"],
    ["d.jpg", "slow"],
  ]);
  const settled = settleArtwork(shows, status);

  assertEquals([...settled.waiting], ["loading"]);
  assertEquals(settled.shows.map((s) => s.id), shows.map((s) => s.id));
  // A failed cover is dropped, leaving the monogram; the others keep theirs.
  assertEquals(settled.shows.map((s) => s.artworkUrlSmall), [
    undefined,
    "a.jpg",
    "b.jpg",
    undefined,
    "d.jpg",
  ]);
  assertEquals(settled.shows[3].artworkUrl, undefined);
});
