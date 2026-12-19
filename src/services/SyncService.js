import { apiRequest } from "./apiClient";

const DB_NAME = "chronosflow_offline_v1";
const DB_VERSION = 1;
const STORE_QUEUE = "mutation_queue";
const STORE_CACHE = "snapshot_cache";

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      resolve(null);
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: "queueKey" });
      }
      if (!db.objectStoreNames.contains(STORE_CACHE)) {
        db.createObjectStore(STORE_CACHE, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAll(storeName) {
  const db = await openDb();
  if (!db) return [];
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(storeName, value) {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(storeName, key) {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGet(storeName, key) {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export class SyncService {
  static async enqueueMutation({ entity, operation, id, data = {} }) {
    const queueKey = `${entity}:${id}`;
    await idbPut(STORE_QUEUE, {
      queueKey,
      entity,
      operation,
      id,
      client_updated_at: new Date().toISOString(),
      data,
    });
  }

  static async getPendingMutations() {
    return idbGetAll(STORE_QUEUE);
  }

  static async saveSnapshot(uid, snapshot) {
    await idbPut(STORE_CACHE, {
      key: `snapshot:${uid}`,
      updatedAt: new Date().toISOString(),
      data: snapshot,
    });
  }

  static async loadSnapshot(uid) {
    const entry = await idbGet(STORE_CACHE, `snapshot:${uid}`);
    return entry?.data || null;
  }

  static async flushAndPull(uid) {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return { offline: true, snapshot: await this.loadSnapshot(uid) };
    }

    const pending = await this.getPendingMutations();
    if (pending.length > 0) {
      const mutations = pending.map(({ entity, operation, id, client_updated_at, data }) => ({
        entity,
        operation,
        id,
        client_updated_at,
        data,
      }));
      const pushRes = await apiRequest("/sync/push", {
        method: "POST",
        body: { mutations },
      });

      const resolvedIds = new Set([
        ...(pushRes.applied || []),
        ...(pushRes.conflicts || []).map((c) => c.id),
      ]);
      for (const item of pending) {
        if (resolvedIds.has(item.id)) {
          await idbDelete(STORE_QUEUE, item.queueKey);
        }
      }
    }

    const snapshot = await apiRequest("/sync/pull");
    await this.saveSnapshot(uid, snapshot);
    return { offline: false, snapshot };
  }
}
