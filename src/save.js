const DB_NAME = "kubidan";
const OLD_DB_NAME = "kubiolam";
const STORE = "worlds";
const KEY = "current";
const LS_KEY = "kubidan-world";
const OLD_LS_KEY = "kubiolam-world";

function openDb(name) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function readStore(db) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(KEY);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

function writeStore(db, data) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(data, KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function deleteStore(db) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function readLocal() {
  for (const key of [LS_KEY, OLD_LS_KEY]) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore a corrupt save and keep looking.
    }
  }
  return null;
}

async function readLegacyDb() {
  try {
    const db = await openDb(OLD_DB_NAME);
    return await readStore(db);
  } catch {
    return null;
  }
}

export async function loadWorld() {
  try {
    const db = await openDb(DB_NAME);
    const current = await readStore(db);
    if (current) return current;
    const legacy = (await readLegacyDb()) || readLocal();
    if (legacy) {
      await writeStore(db, legacy);
      return legacy;
    }
    return null;
  } catch {
    return readLocal();
  }
}

export async function saveWorld(data) {
  try {
    const db = await openDb(DB_NAME);
    await writeStore(db, data);
  } catch {
    localStorage.setItem(LS_KEY, JSON.stringify(data));
  }
}

export async function clearWorld() {
  try {
    await deleteStore(await openDb(DB_NAME));
  } catch {
    // Fall through and clear the older stores too.
  }
  try {
    await deleteStore(await openDb(OLD_DB_NAME));
  } catch {
    // The legacy database may not exist.
  }
  localStorage.removeItem(LS_KEY);
  localStorage.removeItem(OLD_LS_KEY);
}
