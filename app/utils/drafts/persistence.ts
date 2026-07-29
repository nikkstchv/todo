// Механизм: отдельное хранилище несохранённой сессии редактора.
// - Ключ todo-notes:draft:{sessionKey} (не смешивается с сохранёнными заметками).
// - Matching: edit — key/sourceNoteId = noteId; create — sourceNoteId null + session key.
// - Legacy-ключ todo-notes:draft читается и мигрируется в новый формат при совпадении сессии.
// - История undo/redo в черновик не пишется и после перезагрузки не восстанавливается.

import type {
  DraftQuery,
  DraftStorageAdapter,
  EditorDraftV1,
  LoadDraftResult,
} from '../../types/draft'
import type { Note } from '../../types/note'
import type { StorageWriteResult } from '../../types/storage'
import { parseDraftV1 } from './validation'

/** @deprecated Используйте draftStorageKey(sessionKey). Оставлено для миграции. */
export const LEGACY_DRAFT_STORAGE_KEY = 'todo-notes:draft'
export const DRAFT_STORAGE_KEY_PREFIX = 'todo-notes:draft:'
// Фиксированный session-ключ для черновика создания (route /notes/new)
export const CREATE_DRAFT_SESSION_KEY = 'new-note'

export function draftStorageKey(sessionKey: string): string {
  return `${DRAFT_STORAGE_KEY_PREFIX}${sessionKey}`
}

export function isDraftStorageKey(key: string): boolean {
  return key === LEGACY_DRAFT_STORAGE_KEY || key.startsWith(DRAFT_STORAGE_KEY_PREFIX)
}

export function draftSessionKeyFromQuery(query: DraftQuery): string {
  return query.mode === 'edit' ? query.noteId : query.sessionKey
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function serializeDraft(draft: EditorDraftV1): string {
  return JSON.stringify(draft)
}

function parseStoredDraft(raw: string): LoadDraftResult {
  let parsedValue: unknown

  try {
    parsedValue = JSON.parse(raw)
  }
  catch {
    return {
      draft: null,
      error: { code: 'INVALID_JSON' },
    }
  }

  if (isRecord(parsedValue) && parsedValue.version !== 1) {
    return {
      draft: null,
      error: typeof parsedValue.version === 'number'
        ? { code: 'UNSUPPORTED_VERSION' }
        : { code: 'INVALID_STATE' },
    }
  }

  const draft = parseDraftV1(parsedValue)

  return draft === null
    ? {
        draft: null,
        error: { code: 'INVALID_STATE' },
      }
    : {
        draft,
        error: null,
      }
}

function readDraftAtKey(
  storage: DraftStorageAdapter,
  storageKey: string,
): LoadDraftResult {
  const readResult = storage.read(storageKey)

  if (!readResult.success) {
    return {
      draft: null,
      error: readResult.error,
    }
  }

  if (readResult.value === null) {
    return {
      draft: null,
      error: null,
    }
  }

  return parseStoredDraft(readResult.value)
}

function migrateLegacyDraft(
  storage: DraftStorageAdapter,
  draft: EditorDraftV1,
  sessionKey: string,
): LoadDraftResult {
  const writeResult = storage.write(draftStorageKey(sessionKey), serializeDraft(draft))
  if (!writeResult.success) {
    // Черновик всё ещё можно отдать из памяти; legacy остаётся на месте
    return {
      draft,
      error: writeResult.error,
    }
  }

  storage.remove(LEGACY_DRAFT_STORAGE_KEY)

  return {
    draft,
    error: null,
  }
}

export function loadDraft(
  storage: DraftStorageAdapter,
  query: DraftQuery,
): LoadDraftResult {
  const sessionKey = draftSessionKeyFromQuery(query)
  const primary = readDraftAtKey(storage, draftStorageKey(sessionKey))

  if (primary.draft !== null || primary.error !== null) {
    if (primary.draft !== null && findMatchingDraft(primary.draft, query) === null) {
      return {
        draft: null,
        error: { code: 'INVALID_STATE' },
      }
    }

    return primary
  }

  const legacy = readDraftAtKey(storage, LEGACY_DRAFT_STORAGE_KEY)
  if (legacy.draft === null) {
    return legacy
  }

  if (findMatchingDraft(legacy.draft, query) === null) {
    return {
      draft: null,
      error: null,
    }
  }

  return migrateLegacyDraft(storage, legacy.draft, sessionKey)
}

export function saveDraft(
  storage: DraftStorageAdapter,
  draft: EditorDraftV1,
): StorageWriteResult {
  return storage.write(draftStorageKey(draft.key), serializeDraft(draft))
}

export function removeDraft(
  storage: DraftStorageAdapter,
  sessionKey: string,
): StorageWriteResult {
  const primaryResult = storage.remove(draftStorageKey(sessionKey))

  const legacy = readDraftAtKey(storage, LEGACY_DRAFT_STORAGE_KEY)
  if (
    legacy.draft !== null
    && findMatchingDraft(
      legacy.draft,
      sessionKey === CREATE_DRAFT_SESSION_KEY
        ? { mode: 'create', sessionKey }
        : { mode: 'edit', noteId: sessionKey },
    ) !== null
  ) {
    const legacyRemove = storage.remove(LEGACY_DRAFT_STORAGE_KEY)
    if (!legacyRemove.success) {
      return legacyRemove
    }
  }

  return primaryResult
}

export function findMatchingDraft(
  draft: EditorDraftV1 | null,
  query: DraftQuery,
): EditorDraftV1 | null {
  if (draft === null) {
    return null
  }

  // Edit: черновик принадлежит конкретной заметке (key и sourceNoteId = noteId)
  if (query.mode === 'edit') {
    return draft.sourceNoteId === query.noteId && draft.key === query.noteId
      ? draft
      : null
  }

  // Create: только «новый» черновик без sourceNoteId и с session-ключом
  return draft.sourceNoteId === null && draft.key === query.sessionKey
    ? draft
    : null
}

export function restoreDraftNote(draft: EditorDraftV1): Note {
  return {
    ...draft.note,
    todos: draft.note.todos.map(todo => ({ ...todo })),
  }
}

// Черновик старше сохранённой заметки — предупреждаем перед восстановлением
export function isDraftOlderThanNote(
  draft: EditorDraftV1,
  note: Note,
): boolean {
  return Date.parse(draft.updatedAt) < Date.parse(note.updatedAt)
}
