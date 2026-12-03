/**
 * Where files' bytes are kept: the extension's own IndexedDB, on the device.
 * They never sync, and only the clip's record says what each one is.
 */
export type TFileStore = {
  /** Keeps a clip's file. */
  put: (id: string, blob: Blob) => Promise<void>;
  /** A clip's file, or `null` when it's gone. */
  get: (id: string) => Promise<Blob | null>;
  /**
   * Deletes the files of clips that are gone (not among `keep`) and that were
   * kept before `before`: a newer one may belong to a clip still being saved,
   * or to one just deleted that an Undo would bring back.
   *
   * @returns How many were deleted.
   */
  prune: (keep: ReadonlySet<string>, before: number) => Promise<number>;
};

/** How large a file can be to be kept as a clip. */
export const FILE_LIMITS = { maxBytes: 25 * 1024 * 1024 };

/** How long the file of a clip that's gone is kept, for an Undo or a save in progress. */
export const FILE_GRACE_MS = 60 * 60 * 1000;

const DB_NAME = "clave";
const DB_VERSION = 1;
const STORE = "files";

type TEntry = { blob: Blob; at: number };

/**
 * Waits for an IndexedDB request.
 *
 * @param request The request.
 * @returns Its result.
 */
async function settle<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Waits for a transaction to be written.
 *
 * @param transaction The transaction.
 * @returns Once it's written.
 */
async function done(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    const fail = (): void => reject(transaction.error);

    transaction.oncomplete = () => resolve();
    // A failed request aborts its transaction; either way, it isn't written.
    transaction.onerror = fail;
    transaction.onabort = fail;
  });
}

/**
 * Opens the files' store in IndexedDB, once, when it's first needed.
 *
 * @param factory The IndexedDB to use.
 * @param now The clock, for when each file was kept.
 * @returns The store.
 */
export function createFileStore(factory: IDBFactory = globalThis.indexedDB, now: () => number = Date.now): TFileStore {
  let database: Promise<IDBDatabase> | null = null;

  const open = async (): Promise<IDBDatabase> => {
    database ??= (async () => {
      const request = factory.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => request.result.createObjectStore(STORE);

      return settle(request);
    })();

    return database;
  };

  const store = async (mode: IDBTransactionMode): Promise<{ files: IDBObjectStore; transaction: IDBTransaction }> => {
    const transaction = (await open()).transaction(STORE, mode);

    return { files: transaction.objectStore(STORE), transaction };
  };

  return {
    async put(id, blob) {
      const { files, transaction } = await store("readwrite");

      files.put({ blob, at: now() } satisfies TEntry, id);
      await done(transaction);
    },

    async get(id) {
      const { files } = await store("readonly");
      const entry = await settle(files.get(id) as IDBRequest<TEntry | undefined>);

      return entry?.blob ?? null;
    },

    async prune(keep, before) {
      const { files, transaction } = await store("readwrite");
      const cursor = files.openCursor();
      let deleted = 0;

      cursor.onsuccess = () => {
        const current = cursor.result;

        if (current === null) {
          return;
        }

        if (!keep.has(String(current.key)) && (current.value as TEntry).at < before) {
          current.delete();
          deleted += 1;
        }

        current.continue();
      };

      await done(transaction);

      return deleted;
    },
  };
}
