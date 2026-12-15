/**
 * Photo vault for the Smart Daily Plan penalty.
 *
 * Imported photos are COPIED into this browser's IndexedDB. The original files on the
 * user's disk are never read for writing or deleted. A penalty moves a vault copy into
 * a recovery store, where it can be restored for RECOVERY_DAYS before it is purged.
 */

export const RECOVERY_DAYS = 7;
const DB_NAME = 'forestretched_photo_vault';
const DB_VERSION = 1;
const PHOTOS = 'photos';
const RECOVERY = 'recovery';
const DAY_MS = 86_400_000;

export interface VaultPhoto {
  id: string;
  name: string;
  type: string;
  addedAt: number;
  blob: Blob;
  /** Set only for recovery entries. */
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

/** Copies image files into the vault. Returns how many were stored. */
export async function importPhotos(files: File[], now: number = Date.now()): Promise<number> {
  const images = files.filter((f) => f.type.startsWith('image/'));
  if (images.length === 0) return 0;
  const db = await open();
  try {
    const tx = db.transaction(PHOTOS, 'readwrite');
    const store = tx.objectStore(PHOTOS);
    images.forEach((file, index) => {
      const photo: VaultPhoto = {
        id: `vp_${now.toString(36)}_${index}_${Math.random().toString(36).slice(2, 8)}`,
        name: file.name,
        type: file.type,
        addedAt: now,
        blob: file.slice(0, file.size, file.type), // a copy of the bytes; the original File is untouched
      };
      store.put(photo);
    });
    await transactionDone(tx);
    return images.length;
  } finally {
    db.close();
  }
}

export async function listPhotos(): Promise<VaultPhoto[]> {
  const db = await open();
  try {
    const all = await requestToPromise<VaultPhoto[]>(db.transaction(PHOTOS, 'readonly').objectStore(PHOTOS).getAll());
    return all.sort((a, b) => a.addedAt - b.addedAt);
  } finally {
    db.close();
  }
}

export async function listRecovery(): Promise<VaultPhoto[]> {
  const db = await open();
  try {
    const all = await requestToPromise<VaultPhoto[]>(db.transaction(RECOVERY, 'readonly').objectStore(RECOVERY).getAll());
    return all.sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
  } finally {
    db.close();
  }
}

/**
 * Moves up to `count` randomly chosen vault photos into recovery, atomically.
 * Returns how many were moved (fewer than `count` if the vault is short).
 */
export async function movePhotosToRecovery(count: number, now: number = Date.now()): Promise<number> {
  if (count <= 0) return 0;
  const db = await open();
  try {
    const tx = db.transaction([PHOTOS, RECOVERY], 'readwrite');
    const photos = tx.objectStore(PHOTOS);
    const recovery = tx.objectStore(RECOVERY);
    const all = await requestToPromise<VaultPhoto[]>(photos.getAll());

    const pool = [...all];
    const picked: VaultPhoto[] = [];
    while (picked.length < count && pool.length > 0) {
      const index = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(index, 1)[0]);
    }

    for (const photo of picked) {
      recovery.put({ ...photo, deletedAt: now });
      photos.delete(photo.id);
    }
    await transactionDone(tx);
    return picked.length;
  } finally {
    db.close();
  }
}

/** Moves a recovery entry back into the vault. */
export async function restorePhoto(id: string): Promise<void> {
  const db = await open();
  try {
    const tx = db.transaction([PHOTOS, RECOVERY], 'readwrite');
    const recovery = tx.objectStore(RECOVERY);
    const entry = await requestToPromise<VaultPhoto | undefined>(recovery.get(id));
    if (entry) {
      const { deletedAt: _deletedAt, ...photo } = entry;
      tx.objectStore(PHOTOS).put(photo);
      recovery.delete(id);
    }
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

/** Permanently removes recovery entries older than RECOVERY_DAYS. Returns how many were purged. */
export async function purgeExpiredRecovery(now: number = Date.now()): Promise<number> {
  const cutoff = now - RECOVERY_DAYS * DAY_MS;
  const expired = (await listRecovery()).filter((p) => (p.deletedAt ?? 0) < cutoff);
  if (expired.length === 0) return 0;
  const db = await open();
  try {
    const tx = db.transaction(RECOVERY, 'readwrite');
    const store = tx.objectStore(RECOVERY);
    expired.forEach((p) => store.delete(p.id));
    await transactionDone(tx);
    return expired.length;
  } finally {
    db.close();
  }
}
