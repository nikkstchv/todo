import type { Note } from './note'
import type {
  PersistenceError,
  StorageReadResult,
  StorageWriteResult,
} from './storage'

export interface DraftSnapshot {
  key: string
  sourceNoteId: string | null
  note: Note
  tabId?: string
}

export interface EditorDraftV1 extends DraftSnapshot {
  version: 1
  updatedAt: string
}

export type DraftQuery =
  | {
    mode: 'edit'
    noteId: string
  }
  | {
    mode: 'create'
    sessionKey: string
  }

export interface LoadDraftResult {
  draft: EditorDraftV1 | null
  error: PersistenceError | null
}

export interface DraftStorageAdapter {
  read: (key: string) => StorageReadResult
  write: (key: string, value: string) => StorageWriteResult
  remove: (key: string) => StorageWriteResult
}
