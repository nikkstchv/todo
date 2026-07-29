// Механизм: валидация и миграция схемы сохранённого состояния.
// - Отдельный слой от read/write: неизвестная версия и битые данные → ошибка.
// - Не «угадываем» структуру: только явная поддержка известной версии.

import type { Note, TodoItem } from '../../types/note'
import type { PersistedStateV1, PersistenceError } from '../../types/storage'

export type MigrationResult =
  | {
    success: true
    state: PersistedStateV1
  }
  | {
    success: false
    error: PersistenceError
  }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyTrimmedString(value: unknown): value is string {
  return typeof value === 'string'
    && value.length > 0
    && value === value.trim()
}

function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false
  }

  const timestamp = Date.parse(value)

  return Number.isFinite(timestamp)
    && new Date(timestamp).toISOString() === value
}

function parseTodo(value: unknown, ids: Set<string>): TodoItem | null {
  if (
    !isRecord(value)
    || !isNonEmptyTrimmedString(value.id)
    || ids.has(value.id)
    || !isNonEmptyTrimmedString(value.text)
    || typeof value.completed !== 'boolean'
  ) {
    return null
  }

  ids.add(value.id)

  return {
    id: value.id,
    text: value.text,
    completed: value.completed,
  }
}

function parseNote(value: unknown, ids: Set<string>): Note | null {
  if (
    !isRecord(value)
    || !isNonEmptyTrimmedString(value.id)
    || ids.has(value.id)
    || !isNonEmptyTrimmedString(value.title)
    || !Array.isArray(value.todos)
    || !isIsoDate(value.createdAt)
    || !isIsoDate(value.updatedAt)
  ) {
    return null
  }

  ids.add(value.id)

  const todos: TodoItem[] = []

  for (const todoValue of value.todos) {
    const todo = parseTodo(todoValue, ids)

    if (todo === null) {
      return null
    }

    todos.push(todo)
  }

  return {
    id: value.id,
    title: value.title,
    todos,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  }
}

function parseV1(value: Record<string, unknown>): PersistedStateV1 | null {
  if (!Array.isArray(value.notes)) {
    return null
  }

  const ids = new Set<string>()
  const notes: Note[] = []

  for (const noteValue of value.notes) {
    const note = parseNote(noteValue, ids)

    if (note === null) {
      return null
    }

    notes.push(note)
  }

  return {
    version: 1,
    notes,
  }
}

export function migratePersistedState(value: unknown): MigrationResult {
  if (!isRecord(value)) {
    return {
      success: false,
      error: { code: 'INVALID_STATE' },
    }
  }

  if (value.version !== 1) {
    return {
      success: false,
      error: typeof value.version === 'number'
        ? { code: 'UNSUPPORTED_VERSION' }
        : { code: 'INVALID_STATE' },
    }
  }

  const state = parseV1(value)

  return state === null
    ? {
        success: false,
        error: { code: 'INVALID_STATE' },
      }
    : {
        success: true,
        state,
      }
}
