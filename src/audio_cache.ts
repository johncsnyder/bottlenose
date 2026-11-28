/**
 * Episode audio downloaded to the device (IndexedDB). Each episode is stored
 * as fixed-size chunks that always form one run from the start of the file:
 * it downloads in order, and can be played once the run is complete.
 *
 * Capped at MAX_CACHE_BYTES: when full, whole episodes are dropped, least
 * recently played first (LRU), so an episode's run never gets holes.
 */

/** Storage budget for cached audio. */
export const MAX_CACHE_BYTES = 1024 * 1024 * 1024;

interface Meta {
  size: number;
  /** When the entry was last used (ms, strictly increasing). */
  accessed: number;
}

/** Sizes and last-use times of cached entries; decides what to evict. */
export class LruIndex {
  private entries = new Map<string, Meta>();
  private clock = 0;
  /** Bytes held by all entries. */
  total = 0;

  has(key: string): boolean {
    return this.entries.has(key);
  }

  size(key: string): number {
    return this.entries.get(key)?.size ?? 0;
  }

  /** Adds or replaces an entry. `accessed` defaults to now. */
  set(key: string, size: number, accessed = this.tick()): Meta {
    this.delete(key);
    const meta = { size, accessed };
    this.entries.set(key, meta);
    this.total += size;
    this.clock = Math.max(this.clock, accessed);
    return meta;
  }

  /** Marks an entry as just used. */
  touch(key: string): Meta | undefined {
    const meta = this.entries.get(key);
    if (meta) meta.accessed = this.tick();
    return meta;
  }

  delete(key: string): void {
    const meta = this.entries.get(key);
    if (!meta) return;
    this.entries.delete(key);
    this.total -= meta.size;
  }

  /**
   * Removes least recently used entries until within `limit`; returns their
   * keys. `keep` is never removed (the entry in use).
   */
  evict(limit: number, keep?: string): string[] {
    if (this.total <= limit) return [];
    const oldestFirst = [...this.entries].sort((a, b) =>
      a[1].accessed - b[1].accessed
    );
    const dropped: string[] = [];
    for (const [key] of oldestFirst) {
      if (this.total <= limit) break;
      if (key === keep) continue;
      this.delete(key);
      dropped.push(key);
    }
    return dropped;
  }

  private tick(): number {
    return (this.clock = Math.max(Date.now(), this.clock + 1));
  }
}

/**
 * Its own database (not store.ts's), so changing its layout never needs a
 * schema upgrade of the app's data, which other open tabs could block.
 */
const DB_NAME = "bottlenose-audio";
const DB_VERSION = 2;
/** Chunk bytes, keyed `<episode id>#<chunk index>`. */
const CHUNK_STORE = "chunks";
/** Per episode: bytes cached, last use, and how many chunks from the start. */
const EPISODE_STORE = "episodes";

interface EpisodeRecord extends Meta {
  chunks: number;
  /** The whole file is cached. */
  complete?: boolean;
}

let dbPromise: Promise<IDBDatabase> | undefined;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      // Earlier layouts cached differently; start clean.
      const db = req.result;
      for (const name of [...db.objectStoreNames]) db.deleteObjectStore(name);
      db.createObjectStore(CHUNK_STORE);
      db.createObjectStore(EPISODE_STORE);
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

const chunkKey = (episodeId: string, index: number) => `${episodeId}#${index}`;
const chunkKeys = (episodeId: string) =>
  IDBKeyRange.bound(`${episodeId}#`, `${episodeId}#￿`);

const done = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });

interface State {
  db: IDBDatabase;
  lru: LruIndex;
  /** Chunks cached per episode, counted from the start of the file. */
  counts: Map<string, number>;
  /** Episodes whose whole file is cached. */
  complete: Set<string>;
}

let onSaved: ((ids: ReadonlySet<string>) => void) | undefined;

/** Calls `listener` with the fully cached episodes, now and on each change. */
export function watchSaved(
  listener: (ids: ReadonlySet<string>) => void,
): void {
  onSaved = listener;
  void load().then((state) => listener(new Set(state.complete)));
}
let statePromise: Promise<State> | undefined;

/** The database and its index, loaded once from the episode records. */
function load(): Promise<State> {
  statePromise ??= openDb().then((db) =>
    new Promise<State>((resolve, reject) => {
      const state: State = {
        db,
        lru: new LruIndex(),
        counts: new Map(),
        complete: new Set(),
      };
      const req = db.transaction(EPISODE_STORE).objectStore(EPISODE_STORE)
        .openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) return resolve(state);
        const record = cursor.value as EpisodeRecord;
        state.lru.set(String(cursor.key), record.size, record.accessed);
        state.counts.set(String(cursor.key), record.chunks);
        if (record.complete) state.complete.add(String(cursor.key));
        cursor.continue();
      };
      req.onerror = () => reject(req.error);
    })
  );
  return statePromise;
}

function deleteEpisode(tx: IDBTransaction, state: State, id: string): void {
  state.lru.delete(id);
  state.counts.delete(id);
  state.complete.delete(id);
  tx.objectStore(CHUNK_STORE).delete(chunkKeys(id));
  tx.objectStore(EPISODE_STORE).delete(id);
}

/**
 * How many chunks of an episode are cached, from the start of the file.
 * Counts as a use for LRU: call it when the episode is played.
 */
export async function cachedChunks(episodeId: string): Promise<number> {
  const state = await load();
  const chunks = state.counts.get(episodeId) ?? 0;
  const meta = state.lru.touch(episodeId);
  if (meta) {
    const tx = state.db.transaction(EPISODE_STORE, "readwrite");
    const complete = state.complete.has(episodeId);
    tx.objectStore(EPISODE_STORE).put(
      { ...meta, chunks, complete },
      episodeId,
    );
    await done(tx);
  }
  return chunks;
}

export async function getChunk(
  episodeId: string,
  index: number,
): Promise<ArrayBuffer | undefined> {
  const { db } = await load();
  const tx = db.transaction(CHUNK_STORE);
  const req = tx.objectStore(CHUNK_STORE).get(chunkKey(episodeId, index));
  await done(tx);
  return req.result as ArrayBuffer | undefined;
}

/**
 * Adds the next chunks of an episode, then drops other episodes, least
 * recently used first, if over budget. `first` must be the number already
 * cached: if it isn't (another download got ahead, or the episode was
 * evicted), nothing is stored. Returns how many chunks are now cached.
 * `complete` says these chunks finish the file.
 */
export async function putChunks(
  episodeId: string,
  first: number,
  chunks: ArrayBuffer[],
  complete: boolean,
): Promise<number> {
  const state = await load();
  const have = state.counts.get(episodeId) ?? 0;
  if (first !== have) return have;
  const added = chunks.reduce((n, c) => n + c.byteLength, 0);
  const meta = state.lru.set(episodeId, state.lru.size(episodeId) + added);
  state.counts.set(episodeId, have + chunks.length);

  const tx = state.db.transaction([CHUNK_STORE, EPISODE_STORE], "readwrite");
  chunks.forEach((data, i) =>
    tx.objectStore(CHUNK_STORE).put(data, chunkKey(episodeId, first + i))
  );
  tx.objectStore(EPISODE_STORE).put(
    { ...meta, chunks: have + chunks.length, complete },
    episodeId,
  );
  const evicted = state.lru.evict(MAX_CACHE_BYTES, episodeId);
  for (const old of evicted) deleteEpisode(tx, state, old);
  await done(tx);
  if (complete) state.complete.add(episodeId);
  if (complete || evicted.length) onSaved?.(new Set(state.complete));
  return have + chunks.length;
}

/**
 * Removes audio that isn't a whole file: what unfinished downloads left
 * behind. Call at startup, when no download is running.
 */
export async function dropUnfinished(): Promise<void> {
  const state = await load();
  const partial = [...state.counts.keys()].filter((id) =>
    !state.complete.has(id)
  );
  if (!partial.length) return;
  const tx = state.db.transaction([CHUNK_STORE, EPISODE_STORE], "readwrite");
  for (const id of partial) deleteEpisode(tx, state, id);
  await done(tx);
}

/** Removes an episode's cached audio. */
export async function dropEpisode(episodeId: string): Promise<void> {
  const state = await load();
  const tx = state.db.transaction([CHUNK_STORE, EPISODE_STORE], "readwrite");
  const wasComplete = state.complete.has(episodeId);
  deleteEpisode(tx, state, episodeId);
  await done(tx);
  if (wasComplete) onSaved?.(new Set(state.complete));
}
