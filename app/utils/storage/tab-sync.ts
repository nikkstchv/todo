// Механизм: синхронизация сохранённых заметок между вкладками.
// - Обрабатывает storage-событие только для ключа todo-notes:state.
// - newValue === null → пустое состояние (ключ удалён в другой вкладке).
// - Invalid JSON / неуспешная миграция игнорируются, локальный store не затирается.

import type { PersistedStateV1 } from '../../types/storage'
import {
  createEmptyPersistedState,
  NOTES_STORAGE_KEY,
} from './persistence'
import { migratePersistedState } from './migrations'

export interface NotesStorageEvent {
  key: string | null
  newValue: string | null
}

export function applyNotesStorageEvent(
  event: NotesStorageEvent,
  applyState: (state: PersistedStateV1) => void,
): boolean {
  if (event.key !== NOTES_STORAGE_KEY) {
    return false
  }

  // Ключ удалён в другой вкладке -> синхронизируем пустое состояние
  if (event.newValue === null) {
    applyState(createEmptyPersistedState())
    return true
  }

  let parsedValue: unknown

  try {
    parsedValue = JSON.parse(event.newValue)
  }
  catch {
    // Мусорный JSON игнорируем, чтобы не затереть локальный store
    return false
  }

  const migrationResult = migratePersistedState(parsedValue)

  // Неуспешная миграция тоже не применяется — оставляем текущее состояние
  if (!migrationResult.success) {
    return false
  }

  applyState(migrationResult.state)
  return true
}
