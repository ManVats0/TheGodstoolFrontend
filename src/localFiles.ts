// Cleaned files kept on this device only (the browser's own IndexedDB). Nothing here is sent to our servers.
// It survives a reload and a restart. It is cleared on sign out, and the user or the browser can clear it too.
import type { DataSource } from './store'

const DB = 'gt_local_files'
const STORE = 'files'

type Rec = { id: string; name: string; blob: Blob; addedAt: string }

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('no indexedDB'))
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    db =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode)
        const req = fn(tx.objectStore(STORE))
        tx.oncomplete = () => {
          db.close()
          resolve(req.result)
        }
        tx.onerror = tx.onabort = () => {
          db.close()
          reject(tx.error)
        }
      })
  )
}

/** True if the file was saved on this device. Never throws: a failure just means it stays in memory only. */
export async function saveLocalFile(
  src: Pick<DataSource, 'id' | 'name' | 'addedAt'> & { file: File }
): Promise<boolean> {
  try {
    await run('readwrite', s => s.put({ id: src.id, name: src.name, blob: src.file, addedAt: src.addedAt } as Rec))
    // Ask the browser not to evict it when space is low. A hint only; the browser may say no.
    navigator.storage?.persist?.().catch(() => {})
    return true
  } catch {
    return false
  }
}

export async function loadLocalFiles(): Promise<DataSource[]> {
  try {
    const all = (await run('readonly', s => s.getAll())) as Rec[]
    return all.map(r => ({
      id: r.id,
      name: r.name,
      type: 'csv' as const,
      file: new File([r.blob], r.name, { type: 'text/csv' }),
      filename: r.name,
      addedAt: r.addedAt,
    }))
  } catch {
    return []
  }
}

export async function deleteLocalFile(id: string): Promise<void> {
  try {
    await run('readwrite', s => s.delete(id))
  } catch {
    // Nothing to delete, or storage is unavailable.
  }
}

export async function clearLocalFiles(): Promise<void> {
  try {
    await run('readwrite', s => s.clear())
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem('gt_local_source_meta')
  } catch {
    // ignore
  }
}
