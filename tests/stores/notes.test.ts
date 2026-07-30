import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Note } from '../../app/types/note'
import type { StorageAdapter } from '../../app/types/storage'
import { createNotesStoreDefinition } from '../../app/stores/notes'
import { NOTES_STORAGE_KEY } from '../../app/utils/storage/persistence'

const initialNote: Note = {
  id: 'note-1',
  title: 'Shopping',
  todos: [
    {
      id: 'todo-1',
      text: 'Buy milk',
      completed: false,
    },
  ],
  createdAt: '2026-07-29T12:00:00.000Z',
  updatedAt: '2026-07-29T12:30:00.000Z',
}

function cloneNote(note: Note): Note {
  return {
    ...note,
    todos: note.todos.map(todo => ({ ...todo })),
  }
}

function createStorage(initialNotes: Note[] = []): {
  adapter: StorageAdapter
  write: ReturnType<typeof vi.fn>
} {
  const write = vi.fn(() => ({ success: true as const }))
  const serializedState = JSON.stringify({
    version: 1,
    notes: initialNotes,
  })

  return {
    adapter: {
      read: () => ({
        success: true,
        value: serializedState,
      }),
      write,
    },
    write,
  }
}

function createStore(
  storage: StorageAdapter,
  now = new Date('2026-07-29T15:00:00.000Z'),
) {
  const useStore = createNotesStoreDefinition({
    storage,
    now: () => now,
  })

  return useStore()
}

describe('notes store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('loads persisted notes when initialized', () => {
    const { adapter, write } = createStorage([initialNote])
    const store = createStore(adapter)

    store.initialize()

    expect(store.notes).toEqual([initialNote])
    expect(store.persistenceError).toBeNull()
    expect(write).not.toHaveBeenCalled()
  })

  it('creates, updates and deletes notes with one persistence write per operation', () => {
    const { adapter, write } = createStorage()
    const store = createStore(adapter)
    const newNote = {
      ...cloneNote(initialNote),
      id: 'note-2',
      title: '  New note  ',
      updatedAt: '2026-07-29T12:00:00.000Z',
    }

    store.initialize()

    expect(store.create(newNote)).toEqual({ success: true })
    expect(store.getById('note-2')).toMatchObject({
      title: 'New note',
      updatedAt: '2026-07-29T15:00:00.000Z',
    })
    expect(write).toHaveBeenCalledTimes(1)

    const updatedNote = {
      ...newNote,
      title: 'Updated',
      createdAt: '2020-01-01T00:00:00.000Z',
    }

    expect(store.update(updatedNote)).toEqual({ success: true })
    expect(store.getById('note-2')).toMatchObject({
      title: 'Updated',
      createdAt: initialNote.createdAt,
      updatedAt: '2026-07-29T15:00:00.000Z',
    })
    expect(write).toHaveBeenCalledTimes(2)

    expect(store.remove('note-2')).toEqual({ success: true })
    expect(store.getById('note-2')).toBeNull()
    expect(write).toHaveBeenCalledTimes(3)
    expect(write).toHaveBeenLastCalledWith(
      NOTES_STORAGE_KEY,
      JSON.stringify({ version: 1, notes: [] }),
    )
  })

  it('does not expose references that can mutate saved notes', () => {
    const { adapter, write } = createStorage([initialNote])
    const store = createStore(adapter)
    const input = cloneNote(initialNote)

    store.initialize()

    input.title = 'Changed outside'
    input.todos[0]!.text = 'Changed outside'
    const found = store.getById(initialNote.id)
    found!.title = 'Also changed outside'
    found!.todos[0]!.text = 'Also changed outside'
    const listed = store.notes
    listed[0]!.title = 'Changed through list'

    expect(store.getById(initialNote.id)).toEqual(initialNote)
    expect(write).not.toHaveBeenCalled()
  })

  it('returns a controlled error when updating a missing note', () => {
    const { adapter, write } = createStorage()
    const store = createStore(adapter)

    store.initialize()

    expect(store.update(initialNote)).toEqual({
      success: false,
      error: { code: 'NOTE_NOT_FOUND' },
    })
    expect(write).not.toHaveBeenCalled()
  })

  it('replaces local notes from an external state without persisting it', () => {
    const { adapter, write } = createStorage([initialNote])
    const store = createStore(adapter)
    const externalNote = {
      ...cloneNote(initialNote),
      id: 'external-note',
    }

    store.initialize()
    store.applyExternalState({
      version: 1,
      notes: [externalNote],
    })
    externalNote.title = 'Changed outside'

    expect(store.notes).toEqual([{
      ...initialNote,
      id: 'external-note',
    }])
    expect(write).not.toHaveBeenCalled()
  })

  it('rolls back in-memory notes when a write fails', () => {
    const adapter: StorageAdapter = {
      read: () => ({ success: true, value: null }),
      write: () => ({
        success: false,
        error: { code: 'STORAGE_WRITE_FAILED' },
      }),
    }
    const store = createStore(adapter)

    store.initialize()

    expect(store.create(initialNote)).toEqual({
      success: false,
      error: { code: 'STORAGE_WRITE_FAILED' },
    })
    expect(store.persistenceError).toEqual({ code: 'STORAGE_WRITE_FAILED' })
    expect(store.getById(initialNote.id)).toBeNull()
    expect(store.notes).toEqual([])
  })

  it('rolls back an update when persistence fails', () => {
    let allowWrite = true
    const adapter: StorageAdapter = {
      read: () => ({
        success: true,
        value: JSON.stringify({ version: 1, notes: [initialNote] }),
      }),
      write: () => {
        if (!allowWrite) {
          return {
            success: false as const,
            error: { code: 'STORAGE_WRITE_FAILED' as const },
          }
        }

        return { success: true as const }
      },
    }
    const store = createStore(adapter)

    store.initialize()
    allowWrite = false

    expect(store.update({
      ...cloneNote(initialNote),
      title: 'Should not stick',
    })).toEqual({
      success: false,
      error: { code: 'STORAGE_WRITE_FAILED' },
    })
    expect(store.getById(initialNote.id)).toEqual(initialNote)
  })

  it('rolls back a remove when persistence fails', () => {
    let allowWrite = true
    const adapter: StorageAdapter = {
      read: () => ({
        success: true,
        value: JSON.stringify({ version: 1, notes: [initialNote] }),
      }),
      write: () => {
        if (!allowWrite) {
          return {
            success: false as const,
            error: { code: 'STORAGE_WRITE_FAILED' as const },
          }
        }

        return { success: true as const }
      },
    }
    const store = createStore(adapter)

    store.initialize()
    allowWrite = false

    expect(store.remove(initialNote.id)).toEqual({
      success: false,
      error: { code: 'STORAGE_WRITE_FAILED' },
    })
    expect(store.getById(initialNote.id)).toEqual(initialNote)
  })
})
