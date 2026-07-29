// Механизм: постоянное хранилище сохранённых заметок.
// - Versioned state (PersistedStateV1) в localStorage под ключом todo-notes:state.
// - Запись только при create / update / remove заметки, не на каждый символ ввода.
// - При битых/нечитаемых данных — fail-open к пустому state + error наружу.

import type {
  LoadPersistedStateResult,
  PersistedStateV1,
  StorageAdapter,
  StorageWriteResult,
} from '../../types/storage'
import { migratePersistedState } from './migrations'

export const NOTES_STORAGE_KEY = 'todo-notes:state'

export function createEmptyPersistedState(): PersistedStateV1 {
  return {
    version: 1,
    notes: [],
  }
}

export function serializePersistedState(state: PersistedStateV1): string {
  return JSON.stringify(state)
}

export function loadPersistedState(
  storage: StorageAdapter,
): LoadPersistedStateResult {
  const readResult = storage.read(NOTES_STORAGE_KEY)

  // Fail-open: при ошибке чтения отдаём пустой state, чтобы UI не падал
  if (!readResult.success) {
    return {
      state: createEmptyPersistedState(),
      error: readResult.error,
    }
  }

  if (readResult.value === null) {
    return {
      state: createEmptyPersistedState(),
      error: null,
    }
  }

  let parsedValue: unknown

  try {
    parsedValue = JSON.parse(readResult.value)
  }
  catch {
    return {
      state: createEmptyPersistedState(),
      error: { code: 'INVALID_JSON' },
    }
  }

  const migrationResult = migratePersistedState(parsedValue)

  // Битые/неподдерживаемые данные тоже не роняют приложение
  if (!migrationResult.success) {
    return {
      state: createEmptyPersistedState(),
      error: migrationResult.error,
    }
  }

  return {
    state: migrationResult.state,
    error: null,
  }
}

export function savePersistedState(
  storage: StorageAdapter,
  state: PersistedStateV1,
): StorageWriteResult {
  return storage.write(NOTES_STORAGE_KEY, serializePersistedState(state))
}
