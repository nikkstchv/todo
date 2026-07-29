import type { StorageAdapter } from '../../types/storage'

export interface StorageLike {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}

export function createWebStorageAdapter(storage: StorageLike): StorageAdapter {
  return {
    read(key) {
      try {
        return {
          success: true,
          value: storage.getItem(key),
        }
      }
      catch {
        return {
          success: false,
          error: { code: 'STORAGE_READ_FAILED' },
        }
      }
    },
    write(key, value) {
      try {
        storage.setItem(key, value)

        return { success: true }
      }
      catch {
        return {
          success: false,
          error: { code: 'STORAGE_WRITE_FAILED' },
        }
      }
    },
  }
}
