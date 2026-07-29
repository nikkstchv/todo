// Механизм: разбор черновика из storage.
// - Схема ослаблена: title/todo.text могут быть пустыми (незавершённый ввод).
// - Строгая валидация заметки выполняется только при save в notes store.

import type { EditorDraftV1 } from '../../types/draft'
import type { Note, TodoItem } from '../../types/note'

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
  // В черновике text может быть пустым (незавершённый ввод);
  // строгая валидация — только при save заметки
  if (
    !isRecord(value)
    || !isNonEmptyTrimmedString(value.id)
    || ids.has(value.id)
    || typeof value.text !== 'string'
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

function parseDraftNote(value: unknown): Note | null {
  // title — обычная string (в т.ч. пустая): черновик допускает незавершённый ввод
  if (
    !isRecord(value)
    || !isNonEmptyTrimmedString(value.id)
    || typeof value.title !== 'string'
    || !Array.isArray(value.todos)
    || !isIsoDate(value.createdAt)
    || !isIsoDate(value.updatedAt)
  ) {
    return null
  }

  const ids = new Set<string>([value.id])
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

export function parseDraftV1(value: unknown): EditorDraftV1 | null {
  if (
    !isRecord(value)
    || value.version !== 1
    || !isNonEmptyTrimmedString(value.key)
    || !isIsoDate(value.updatedAt)
    || (
      value.sourceNoteId !== null
      && !isNonEmptyTrimmedString(value.sourceNoteId)
    )
    || (
      value.tabId !== undefined
      && !isNonEmptyTrimmedString(value.tabId)
    )
  ) {
    return null
  }

  const note = parseDraftNote(value.note)

  if (
    note === null
    || (
      value.sourceNoteId !== null
      && (value.key !== value.sourceNoteId || note.id !== value.sourceNoteId)
    )
  ) {
    return null
  }

  const draft: EditorDraftV1 = {
    version: 1,
    key: value.key,
    sourceNoteId: value.sourceNoteId,
    note,
    updatedAt: value.updatedAt,
  }

  if (typeof value.tabId === 'string') {
    draft.tabId = value.tabId
  }

  return draft
}
