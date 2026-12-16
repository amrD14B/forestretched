/**
 * Penalty photo vault. Pictures live ONLY in this browser (IndexedDB), as the
 * app's own copies. Your original files are never read again or touched.
 * Because it is local, the vault does not sync between devices.
 */

const DB_NAME = 'forestretched-vault';
const STORE = 'photos';

export interface VaultPhoto {
  id: string;
  name: string;
  addedAt: string;
  blob: Blob;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Could not open the photo vault'));
  });
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('Vault operation failed'));
        tx.oncomplete = () => db.close();
      }),
  );
}

export async function listPhotos(): Promise<VaultPhoto[]> {
  const all = await run<VaultPhoto[]>('readonly', (s) => s.getAll() as IDBRequest<VaultPhoto[]>);
  return all.sort((a, b) => a.addedAt.localeCompare(b.addedAt));
}

export async function listPhotoIds(): Promise<string[]> {
  const keys = await run<IDBValidKey[]>('readonly', (s) => s.getAllKeys());
  return keys.map(String);
}

export async function getPhoto(id: string): Promise<VaultPhoto | undefined> {
  return run<VaultPhoto | undefined>('readonly', (s) => s.get(id) as IDBRequest<VaultPhoto | undefined>);
}

export async function addPhotos(files: File[]): Promise<number> {
  let n = 0;
  for (const f of files) {
    if (!f.type.startsWith('image/')) continue;
    const photo: VaultPhoto = {
      id: `ph_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      name: f.name,
      addedAt: new Date().toISOString(),
      blob: f,
    };
    await run('readwrite', (s) => s.put(photo));
    n += 1;
  }
  return n;
}

export async function deletePhoto(id: string): Promise<void> {
  await run('readwrite', (s) => s.delete(id));
}
