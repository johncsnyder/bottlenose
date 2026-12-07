/**
 * Episodes' transcripts, as the app holds them: fetched from where the
 * feed says (transcript.ts reads them) when one is asked for, and kept
 * with a downloaded episode so it can be read without the network.
 */
import { signal } from "@preact/signals";
import type { Episode } from "./episodes.ts";
import { fetchJson } from "./net.ts";
import { savedAudio } from "./state.ts";
import * as store from "./store.ts";
import { parseTranscript, type Word } from "./transcript.ts";

/** Where an episode's transcript has got to. */
export type TranscriptState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; words: readonly Word[] };

/** By episode id, for the episodes whose transcript has been asked for. */
export const transcripts = signal<ReadonlyMap<string, TranscriptState>>(
  new Map(),
);

const key = (episodeId: string) => `transcript:${episodeId}`;

function set(id: string, state: TranscriptState | undefined): void {
  const next = new Map(transcripts.value);
  if (state) next.set(id, state);
  else next.delete(id);
  transcripts.value = next;
}

/**
 * Has an episode's transcript at hand, if it has one: the copy kept with
 * its download, else fetched (and kept, if the episode is downloaded, or
 * `keep` says it has just been). Asked again after it failed, it tries
 * again.
 */
export async function loadTranscript(e: Episode, keep = false): Promise<void> {
  const url = e.transcriptUrl;
  const held = transcripts.value.get(e.id);
  if (!url || held?.status === "loading") return;
  if (held?.status === "ready") {
    if (keep) void store.set(key(e.id), held.words).catch(() => {});
    return;
  }
  set(e.id, { status: "loading" });
  try {
    let words = await store.get<Word[]>(key(e.id)).catch(() => undefined);
    if (!words) {
      words = parseTranscript(await fetchJson(url));
      if (keep || savedAudio.value.has(e.id)) {
        void store.set(key(e.id), words).catch(() => {});
      }
    }
    set(e.id, { status: "ready", words });
  } catch (err) {
    console.warn("Transcript not loaded", e.title, err);
    set(e.id, { status: "error" });
  }
}

/** Forgets the copy kept with an episode's download: it has been removed. */
export function dropTranscript(episodeId: string): void {
  void store.del(key(episodeId)).catch(() => {});
}
