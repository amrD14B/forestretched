/**
 * Shared IndexedDB photo vault for the legacy Plan Vault and Smart Daily Plan.
 * Imported images are copied into this browser. Penalties move copies into a
 * seven-day recovery store. Original files on disk are never modified/deleted.
 * The existing database name is retained so previously imported photos survive.
 */
export const RECOVERY_DAYS = 7;
const DB_NAME = 'forestretched-vault';
const DB_VERSION = 2;
const PHOTOS = 'photos';
const RECOVERY = 'recovery';
const DAY_MS = 86_400_000;

export interface VaultPhoto {
  id: string;
  name: string;
  type?: string;
  addedAt: string | number;
  blob: Blob;
  deletedAt?: number;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PHOTOS)) db.createObjectStore(PHOTOS, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(RECOVERY)) db.createObjectStore(RECOVERY, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open photo vault'));
    request.onblocked = () => reject(new Error('Photo vault upgrade is blocked. Close other Forestretched tabs and retry.'));
  });
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Vault request failed'));
  });
}
function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Vault transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('Vault transaction aborted'));
  });
}
function timeValue(value: string | number): number {
  return typeof value === 'number' ? value : (Date.parse(value) || 0);
}

export async function importPhotos(files: File[], now = Date.now()): Promise<number> {
  const images = files.filter((file) => file.type.startsWith('image/'));
  if (!images.length) return 0;
  const db = await open();
  try {
    const tx = db.transaction(PHOTOS, 'readwrite');
    const done = transactionDone(tx);
    images.forEach((file, index) => tx.objectStore(PHOTOS).put({
      id: `vp_${now.toString(36)}_${index}_${Math.random().toString(36).slice(2, 8)}`,
      name: file.name,
      type: file.type,
      addedAt: now,
      blob: file.slice(0, file.size, file.type),
    } satisfies VaultPhoto));
    await done;
    return images.length;
  } finally { db.close(); }
}

/** Backwards-compatible alias used by the original Vault UI. */
export async function addPhotos(files: File[]): Promise<number> { return importPhotos(files); }

export async function listPhotos(): Promise<VaultPhoto[]> {
  const db = await open();
  try {
    const photos = await requestToPromise<VaultPhoto[]>(db.transaction(PHOTOS, 'readonly').objectStore(PHOTOS).getAll());
    return photos.sort((a, b) => timeValue(a.addedAt) - timeValue(b.addedAt));
  } finally { db.close(); }
}
export async function listPhotoIds(): Promise<string[]> {
  const db = await open();
  try {
    const keys = await requestToPromise<IDBValidKey[]>(db.transaction(PHOTOS, 'readonly').objectStore(PHOTOS).getAllKeys());
    return keys.map(String);
  } finally { db.close(); }
}
export async function getPhoto(id: string): Promise<VaultPhoto | undefined> {
  const db = await open();
  try {
    return await requestToPromise<VaultPhoto | undefined>(db.transaction(PHOTOS, 'readonly').objectStore(PHOTOS).get(id));
  } finally { db.close(); }
}
export async function deletePhoto(id: string): Promise<void> {
  const db = await open();
  try {
    const tx = db.transaction(PHOTOS, 'readwrite');
    const done = transactionDone(tx);
    tx.objectStore(PHOTOS).delete(id);
    await done;
  } finally { db.close(); }
}
export async function listRecovery(): Promise<VaultPhoto[]> {
  const db = await open();
  try {
    const photos = await requestToPromise<VaultPhoto[]>(db.transaction(RECOVERY, 'readonly').objectStore(RECOVERY).getAll());
    return photos.sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
  } finally { db.close(); }
}
export async function movePhotosToRecovery(count: number, now = Date.now()): Promise<number> {
  if (count <= 0) return 0;
  const db = await open();
  try {
    const tx = db.transaction([PHOTOS, RECOVERY], 'readwrite');
    const done = transactionDone(tx);
    const photosStore = tx.objectStore(PHOTOS);
    const recoveryStore = tx.objectStore(RECOVERY);
    const pool = [...await requestToPromise<VaultPhoto[]>(photosStore.getAll())];
    const selected: VaultPhoto[] = [];
    while (selected.length < count && pool.length) selected.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    selected.forEach((photo) => {
      recoveryStore.put({ ...photo, deletedAt: now });
      photosStore.delete(photo.id);
    });
    await done;
    return selected.length;
  } finally { db.close(); }
}
export async function restorePhoto(id: string): Promise<void> {
  const db = await open();
  try {
    const tx = db.transaction([PHOTOS, RECOVERY], 'readwrite');
    const done = transactionDone(tx);
    const recoveryStore = tx.objectStore(RECOVERY);
    const entry = await requestToPromise<VaultPhoto | undefined>(recoveryStore.get(id));
    if (entry) {
      const { deletedAt: _deletedAt, ...photo } = entry;
      tx.objectStore(PHOTOS).put(photo);
      recoveryStore.delete(id);
    }
    await done;
  } finally { db.close(); }
}
export async function purgeExpiredRecovery(now = Date.now()): Promise<number> {
  const cutoff = now - RECOVERY_DAYS * DAY_MS;
  const expired = (await listRecovery()).filter((photo) => (photo.deletedAt ?? 0) < cutoff);
  if (!expired.length) return 0;
  const db = await open();
  try {
    const tx = db.transaction(RECOVERY, 'readwrite');
    const done = transactionDone(tx);
    const store = tx.objectStore(RECOVERY);
    expired.forEach((photo) => store.delete(photo.id));
    await done;
    return expired.length;
  } finally { db.close(); }
}
