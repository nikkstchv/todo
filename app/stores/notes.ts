// Механизм: in-memory источник истины для сохранённых заметок (Pinia).
// - initialize() читает versioned state из storage один раз.
// - create / update / remove вызывают persist() в localStorage.
// - При ошибке persist память откатывается, чтобы UI не расходился с storage.
// - applyExternalState обновляет только память (без write), чтобы не зациклить tab-sync.

import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import type { Note, TodoItem } from '../types/note'
import type {
  PersistenceError,
  PersistedStateV1,
  StorageAdapter,
} from '../types/storage'
import { validateNote } from '../utils/notes/note'
import {
  loadPersistedState,
  savePersistedState,
} from '../utils/storage/persistence'
import {
  createWebStorageAdapter,
  type StorageLike,
} from '../utils/storage/web-storage'

export interface NotesStoreDependencies {
  storage: StorageAdapter
  now: () => Date
}

export type NotesStoreError =
  | PersistenceError
  | {
    code: 'INVALID_NOTE'
  }
  | {
    code: 'NOTE_ALREADY_EXISTS'
  }
  | {
    code: 'NOTE_NOT_FOUND'
  }

export type NotesStoreMutationResult =
  | {
    success: true
  }
  | {
    success: false
    error: NotesStoreError
  }

function cloneTodo(todo: TodoItem): TodoItem {
  return { ...todo }
}

function cloneNote(note: Note): Note {
  return {
    ...note,
    todos: note.todos.map(cloneTodo),
  }
}

function cloneNotes(notes: readonly Note[]): Note[] {
  return notes.map(cloneNote)
}

export function createNotesStoreDefinition(
  dependencies: NotesStoreDependencies,
) {
  return defineStore('notes', () => {
    const savedNotes = ref<Note[]>([])
    const initialized = ref(false)
    const persistenceError = ref<PersistenceError | null>(null)

    // Наружу отдаём копии, чтобы потребители не мутировали store напрямую
    const notes = computed(() => cloneNotes(savedNotes.value))

    function persist(): NotesStoreMutationResult {
      const result = savePersistedState(dependencies.storage, {
        version: 1,
        notes: cloneNotes(savedNotes.value),
      })

      if (!result.success) {
        persistenceError.value = result.error

        return result
      }

      persistenceError.value = null

      return result
    }

    function initialize(): void {
      if (initialized.value) {
        return
      }

      const result = loadPersistedState(dependencies.storage)

      savedNotes.value = cloneNotes(result.state.notes)
      persistenceError.value = result.error
      initialized.value = true
    }

    function getById(id: string): Note | null {
      const note = savedNotes.value.find(candidate => candidate.id === id)

      return note === undefined ? null : cloneNote(note)
    }

    function create(note: Note): NotesStoreMutationResult {
      if (savedNotes.value.some(candidate => candidate.id === note.id)) {
        return {
          success: false,
          error: { code: 'NOTE_ALREADY_EXISTS' },
        }
      }

      const validation = validateNote(note)

      if (!validation.valid) {
        return {
          success: false,
          error: { code: 'INVALID_NOTE' },
        }
      }

      savedNotes.value.push({
        ...cloneNote(validation.value),
        updatedAt: dependencies.now().toISOString(),
      })

      const result = persist()

      // Откат памяти при ошибке записи — иначе UI показывает «сохранённую» заметку без localStorage
      if (!result.success) {
        savedNotes.value.pop()
      }

      return result
    }

    function update(note: Note): NotesStoreMutationResult {
      const noteIndex = savedNotes.value.findIndex(
        candidate => candidate.id === note.id,
      )

      if (noteIndex === -1) {
        return {
          success: false,
          error: { code: 'NOTE_NOT_FOUND' },
        }
      }

      const validation = validateNote(note)

      if (!validation.valid) {
        return {
          success: false,
          error: { code: 'INVALID_NOTE' },
        }
      }

      const savedNote = savedNotes.value[noteIndex]

      if (savedNote === undefined) {
        return {
          success: false,
          error: { code: 'NOTE_NOT_FOUND' },
        }
      }

      const previousNote = cloneNote(savedNote)

      savedNotes.value[noteIndex] = {
        ...cloneNote(validation.value),
        // createdAt задаётся при создании и не перезаписывается при update
        createdAt: savedNote.createdAt,
        updatedAt: dependencies.now().toISOString(),
      }

      const result = persist()

      if (!result.success) {
        savedNotes.value[noteIndex] = previousNote
      }

      return result
    }

    function remove(id: string): NotesStoreMutationResult {
      const noteIndex = savedNotes.value.findIndex(note => note.id === id)

      if (noteIndex === -1) {
        return {
          success: false,
          error: { code: 'NOTE_NOT_FOUND' },
        }
      }

      const [removedNote] = savedNotes.value.splice(noteIndex, 1)

      if (removedNote === undefined) {
        return {
          success: false,
          error: { code: 'NOTE_NOT_FOUND' },
        }
      }

      const result = persist()

      if (!result.success) {
        savedNotes.value.splice(noteIndex, 0, removedNote)
      }

      return result
    }

    // Внешний sync: только обновляем память, без повторной записи в storage
    // (иначе получим цикл storage-событий между вкладками)
    function applyExternalState(state: PersistedStateV1): void {
      savedNotes.value = cloneNotes(state.notes)
      persistenceError.value = null
      initialized.value = true
    }

    return {
      notes,
      initialized,
      persistenceError,
      initialize,
      getById,
      create,
      update,
      remove,
      applyExternalState,
    }
  })
}

const browserStorage: StorageLike = {
  getItem: key => globalThis.localStorage.getItem(key),
  setItem: (key, value) => globalThis.localStorage.setItem(key, value),
}

export const useNotesStore = createNotesStoreDefinition({
  storage: createWebStorageAdapter(browserStorage),
  now: () => new Date(),
})
