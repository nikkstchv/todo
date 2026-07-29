import type { Note } from './note'

export interface PersistedStateV1 {
  version: 1
  notes: Note[]
}

export type PersistenceErrorCode =
  | 'INVALID_JSON'
  | 'INVALID_STATE'
  | 'STORAGE_READ_FAILED'
  | 'STORAGE_WRITE_FAILED'
  | 'UNSUPPORTED_VERSION'

export interface PersistenceError {
  code: PersistenceErrorCode
}

export interface StorageReadSuccess {
  success: true
  value: string | null
}

export interface StorageWriteSuccess {
  success: true
}

export interface StorageFailure {
  success: false
  error: PersistenceError
}

export type StorageReadResult = StorageReadSuccess | StorageFailure
export type StorageWriteResult = StorageWriteSuccess | StorageFailure

export interface StorageAdapter {
  read: (key: string) => StorageReadResult
  write: (key: string, value: string) => StorageWriteResult
}

export interface LoadPersistedStateResult {
  state: PersistedStateV1
  error: PersistenceError | null
}
