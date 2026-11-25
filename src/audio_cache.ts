/**
 * On-device cache of audio chunks (IndexedDB), so replaying or seeking back
 * doesn't download again. Capped at MAX_CACHE_BYTES: when full, the chunks
 * used least recently are dropped first (LRU).
 */
/**
 * Its own database (not store.ts's), so adding it didn't need a schema
 * upgrade of the app's data, which other open tabs would block.
 */
const DB_NAME = "bottlenose-audio";
const CHUNK_STORE = "chunks";
/** Per-chunk size and last access, kept apart so a read doesn't rewrite audio. */
const CHUNK_META_STORE = "chunkMeta";

let dbPromise: Promise<IDBDatabase> | undefined;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(CHUNK_STORE);
      req.result.createObjectStore(CHUNK_META_STORE);
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

/** Storage budget for cached audio. */
export const MAX_CACHE_BYTES = 200 * 1024 * 1024;

interface Meta {
  size: number;
  /** When the chunk was last read or written (ms, strictly increasing). */
  accessed: number;
}

/** Sizes and last-access times of cached chunks; decides what to evict. */
export class LruIndex {
  private entries = new Map<string, Meta>();
  private clock = 0;
  /** Bytes held by all entries. */
  total = 0;

  has(key: string): boolean {
    return this.entries.has(key);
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

  keys(): string[] {
    return [...this.entries.keys()];
  }

  delete(key: string): void {
    const meta = this.entries.get(key);
    if (!meta) return;
    this.entries.delete(key);
    this.total -= meta.size;
  }

  /** Removes least recently used entries until within `limit`; returns their keys. */
  evict(limit: number): string[] {
    if (this.total <= limit) return [];
    const oldestFirst = [...this.entries].sort((a, b) =>
      a[1].accessed - b[1].accessed
    );
    const dropped: string[] = [];
    for (const [key] of oldestFirst) {
      if (this.total <= limit) break;
      this.delete(key);
      dropped.push(key);
    }
    return dropped;
  }

  private tick(): number {
    return (this.clock = Math.max(Date.now(), this.clock + 1));
  }
}

const chunkKey = (episodeId: string, index: number) => `${episodeId}#${index}`;

const done = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });

let indexPromise: Promise<LruIndex> | undefined;

/** The index, loaded once from the stored metadata. */
function loadIndex(): Promise<LruIndex> {
  indexPromise ??= openDb().then((db) =>
    new Promise<LruIndex>((resolve, reject) => {
      const index = new LruIndex();
      const req = db.transaction(CHUNK_META_STORE).objectStore(CHUNK_META_STORE)
        .openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) return resolve(index);
        const meta = cursor.value as Meta;
        index.set(String(cursor.key), meta.size, meta.accessed);
        cursor.continue();
      };
      req.onerror = () => reject(req.error);
    })
  );
  return indexPromise;
}

/** A cached chunk, or undefined. Counts as a use for LRU. */
export async function getChunk(
  episodeId: string,
  chunk: number,
): Promise<ArrayBuffer | undefined> {
  const [db, index] = await Promise.all([openDb(), loadIndex()]);
  const key = chunkKey(episodeId, chunk);
  if (!index.has(key)) return undefined;
  const tx = db.transaction([CHUNK_STORE, CHUNK_META_STORE], "readwrite");
  const req = tx.objectStore(CHUNK_STORE).get(key);
  const meta = index.touch(key);
  if (meta) tx.objectStore(CHUNK_META_STORE).put(meta, key);
  await done(tx);
  if (!req.result) index.delete(key);
  return req.result as ArrayBuffer | undefined;
}

/** Caches a chunk, then evicts the least recently used if over budget. */
export async function putChunk(
  episodeId: string,
  chunk: number,
  data: ArrayBuffer,
): Promise<void> {
  const [db, index] = await Promise.all([openDb(), loadIndex()]);
  const key = chunkKey(episodeId, chunk);
  const meta = index.set(key, data.byteLength);
  const dropped = index.evict(MAX_CACHE_BYTES);
  const tx = db.transaction([CHUNK_STORE, CHUNK_META_STORE], "readwrite");
  tx.objectStore(CHUNK_STORE).put(data, key);
  tx.objectStore(CHUNK_META_STORE).put(meta, key);
  for (const old of dropped) {
    tx.objectStore(CHUNK_STORE).delete(old);
    tx.objectStore(CHUNK_META_STORE).delete(old);
  }
  await done(tx);
}

/** Removes every cached chunk of an episode (its file changed). */
export async function dropEpisode(episodeId: string): Promise<void> {
  const [db, index] = await Promise.all([openDb(), loadIndex()]);
  const prefix = chunkKey(episodeId, 0).slice(0, -1);
  const keys = index.keys().filter((k) => k.startsWith(prefix));
  if (!keys.length) return;
  const tx = db.transaction([CHUNK_STORE, CHUNK_META_STORE], "readwrite");
  for (const key of keys) {
    index.delete(key);
    tx.objectStore(CHUNK_STORE).delete(key);
    tx.objectStore(CHUNK_META_STORE).delete(key);
  }
  await done(tx);
}
