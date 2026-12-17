import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import type { RememberedPrivateKey, StoredRecord } from "@/types/types-message";

const REMEMBERED_KEY_STORE_CONFIG = KAKIOKI_CONFIG.rememberedKeyStore;

function isIndexedDBAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(
      REMEMBERED_KEY_STORE_CONFIG.databaseName,
      REMEMBERED_KEY_STORE_CONFIG.databaseVersion
    );
    request.onupgradeneeded = () => {
      const db = request.result;
      if (
        !db.objectStoreNames.contains(REMEMBERED_KEY_STORE_CONFIG.storeName)
      ) {
        db.createObjectStore(REMEMBERED_KEY_STORE_CONFIG.storeName);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("IndexedDB open failed"));
    request.onblocked = () => reject(new Error("IndexedDB open blocked"));
  });
}

function runReadWriteTransaction(
  db: IDBDatabase,
  operation: (store: IDBObjectStore) => void,
  operationName: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      REMEMBERED_KEY_STORE_CONFIG.storeName,
      "readwrite"
    );
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error(`IndexedDB ${operationName} failed`));
    tx.onabort = () =>
      reject(tx.error ?? new Error(`IndexedDB ${operationName} aborted`));
    operation(tx.objectStore(REMEMBERED_KEY_STORE_CONFIG.storeName));
  });
}

export async function saveRememberedPrivateKey(
  userId: number,
  privateKey: Uint8Array
): Promise<void> {
  if (!isIndexedDBAvailable()) {
    return;
  }
  const key = await globalThis.crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
  const iv = globalThis.crypto.getRandomValues(
    new Uint8Array(REMEMBERED_KEY_STORE_CONFIG.ivBytes)
  );
  const data = new Uint8Array(privateKey.length);
  data.set(privateKey);
  const ciphertext = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    data
  );
  const record: StoredRecord = { userId, key, iv, ciphertext };
  const db = await openDatabase();
  try {
    await runReadWriteTransaction(
      db,
      (store) => {
        store.put(record, REMEMBERED_KEY_STORE_CONFIG.recordKey);
      },
      "write"
    );
  } finally {
    db.close();
  }
}

export async function loadRememberedPrivateKey(): Promise<RememberedPrivateKey | null> {
  if (!isIndexedDBAvailable()) {
    return null;
  }
  try {
    const db = await openDatabase();
    let record: StoredRecord | undefined;
    try {
      record = await new Promise<StoredRecord | undefined>(
        (resolve, reject) => {
          const tx = db.transaction(
            REMEMBERED_KEY_STORE_CONFIG.storeName,
            "readonly"
          );
          const request = tx
            .objectStore(REMEMBERED_KEY_STORE_CONFIG.storeName)
            .get(REMEMBERED_KEY_STORE_CONFIG.recordKey);
          request.onsuccess = () =>
            resolve(request.result as StoredRecord | undefined);
          request.onerror = () =>
            reject(request.error ?? new Error("IndexedDB read failed"));
        }
      );
    } finally {
      db.close();
    }
    if (!record) {
      return null;
    }
    const decrypted = await globalThis.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: record.iv },
      record.key,
      record.ciphertext
    );
    return { userId: record.userId, privateKey: new Uint8Array(decrypted) };
  } catch (error) {
    console.error("Failed to load remembered private key:", error);
    await clearRememberedPrivateKey();
    return null;
  }
}

export async function clearRememberedPrivateKey(): Promise<void> {
  if (!isIndexedDBAvailable()) {
    return;
  }
  try {
    const db = await openDatabase();
    try {
      await runReadWriteTransaction(
        db,
        (store) => {
          store.delete(REMEMBERED_KEY_STORE_CONFIG.recordKey);
        },
        "delete"
      );
    } finally {
      db.close();
    }
  } catch (error) {
    console.error("Failed to clear remembered private key:", error);
  }
}
