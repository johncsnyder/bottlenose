/**
 * Minimal typed key/value store backed by IndexedDB, for persisting user
 * state and data on the device. IndexedDB (unlike localStorage) is async,
 * holds structured data, and has far larger quotas.
 */

const DB_NAME = "bottlenose";
const DB_VERSION = 1;
const STORE = "kv";

let dbPromise: Promise<IDBDatabase> | undefined;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => {
      // Don't block a newer version of the app from upgrading the database.
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function run<T>(
  mode: IDBTransactionMode,
  op: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = op(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function get<T>(key: string): Promise<T | undefined> {
  return run("readonly", (s) => s.get(key) as IDBRequest<T | undefined>);
}

export async function set<T>(key: string, value: T): Promise<void> {
  await run("readwrite", (s) => s.put(value, key));
}

export async function del(key: string): Promise<void> {
  await run("readwrite", (s) => s.delete(key));
}

/** Ask the browser not to evict our data under storage pressure. */
export async function requestPersistence(): Promise<boolean> {
  return (await navigator.storage?.persist?.()) ?? false;
}
