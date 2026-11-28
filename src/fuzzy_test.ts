import { assert, assertEquals } from "@std/assert";
import { fuzzyScore, fuzzySearch } from "./fuzzy.ts";

Deno.test("fuzzyScore finds characters in order, with gaps", () => {
  assert(fuzzyScore("rdlb", "Radiolab") !== undefined);
  assert(fuzzyScore("dly", "The Daily") !== undefined);
  assertEquals(fuzzyScore("bald", "Radiolab"), undefined); // out of order
  assertEquals(fuzzyScore("xyz", "Radiolab"), undefined);
});

Deno.test("fuzzyScore ignores case and accents", () => {
  assert(fuzzyScore("CAFE", "Café society") !== undefined);
});

Deno.test("fuzzyScore doesn't match characters scattered across the text", () => {
  // r…d…l…b are all there, but nowhere near each other.
  assertEquals(
    fuzzyScore("rdlb", "Remarkable days at the old library"),
    undefined,
  );
});

Deno.test("fuzzyScore needs every word, in any order", () => {
  const text = "The Daily Measles Is Officially Back";
  assert(fuzzyScore("measles daily", text) !== undefined);
  assertEquals(fuzzyScore("measles radiolab", text), undefined);
  assertEquals(fuzzyScore("   ", text), undefined);
});

Deno.test("fuzzyScore prefers tight matches and word starts", () => {
  const exact = fuzzyScore("bliss", "Radiolab Bliss")!;
  const loose = fuzzyScore("blss", "Radiolab Bliss")!;
  const inside = fuzzyScore("liss", "Radiolab Bliss")!;
  assert(exact > loose);
  assert(exact > inside);
});

Deno.test("fuzzySearch lists the best matches first", () => {
  const items = ["Inside the lab", "Radiolab", "Labor of love", "The Daily"];
  assertEquals(fuzzySearch("lab", items, (s) => s), [
    "Inside the lab",
    "Labor of love",
    "Radiolab",
  ]);
});
