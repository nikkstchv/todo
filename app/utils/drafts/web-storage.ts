import type { DraftStorageAdapter } from '../../types/draft'

export interface DraftStorageLike {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}

export function createDraftWebStorageAdapter(
  storage: DraftStorageLike,
): DraftStorageAdapter {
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
    remove(key) {
      try {
        storage.removeItem(key)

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
