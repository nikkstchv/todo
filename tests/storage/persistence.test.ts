import { describe, expect, it } from 'vitest'

import type { Note } from '../../app/types/note'
import {
  createEmptyPersistedState,
  loadPersistedState,
  NOTES_STORAGE_KEY,
  savePersistedState,
} from '../../app/utils/storage/persistence'
import {
  createWebStorageAdapter,
  type StorageLike,
} from '../../app/utils/storage/web-storage'

const note: Note = {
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

function createMemoryStorage(initialValue?: string): StorageLike {
  const values = new Map<string, string>()

  if (initialValue !== undefined) {
    values.set(NOTES_STORAGE_KEY, initialValue)
  }

  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value)
    },
  }
}

describe('persisted notes storage', () => {
  it('saves and reads valid state without data loss', () => {
    const adapter = createWebStorageAdapter(createMemoryStorage())
    const state = {
      version: 1 as const,
      notes: [note],
    }

    expect(savePersistedState(adapter, state)).toEqual({ success: true })
    expect(loadPersistedState(adapter)).toEqual({
      state,
      error: null,
    })
  })

  it('returns empty state when the key is absent', () => {
    const adapter = createWebStorageAdapter(createMemoryStorage())

    expect(loadPersistedState(adapter)).toEqual({
      state: createEmptyPersistedState(),
      error: null,
    })
  })

  it('safely rejects invalid JSON', () => {
    const adapter = createWebStorageAdapter(createMemoryStorage('{not-json'))

    expect(loadPersistedState(adapter)).toEqual({
      state: createEmptyPersistedState(),
      error: { code: 'INVALID_JSON' },
    })
  })

  it('safely rejects an invalid data structure', () => {
    const adapter = createWebStorageAdapter(
      createMemoryStorage(JSON.stringify({
        version: 1,
        notes: [{ ...note, todos: [{ ...note.todos[0], completed: 'no' }] }],
      })),
    )

    expect(loadPersistedState(adapter)).toEqual({
      state: createEmptyPersistedState(),
      error: { code: 'INVALID_STATE' },
    })
  })

  it('safely rejects an unknown schema version', () => {
    const adapter = createWebStorageAdapter(
      createMemoryStorage(JSON.stringify({ version: 2, notes: [note] })),
    )

    expect(loadPersistedState(adapter)).toEqual({
      state: createEmptyPersistedState(),
      error: { code: 'UNSUPPORTED_VERSION' },
    })
  })

  it('handles storage read failures without throwing', () => {
    const adapter = createWebStorageAdapter({
      getItem: () => {
        throw new Error('Access denied')
      },
      setItem: () => {},
    })

    expect(loadPersistedState(adapter)).toEqual({
      state: createEmptyPersistedState(),
      error: { code: 'STORAGE_READ_FAILED' },
    })
  })

  it('handles quota errors without throwing', () => {
    const adapter = createWebStorageAdapter({
      getItem: () => null,
      setItem: () => {
        throw new Error('Quota exceeded')
      },
    })

    expect(savePersistedState(adapter, {
      version: 1,
      notes: [note],
    })).toEqual({
      success: false,
      error: { code: 'STORAGE_WRITE_FAILED' },
    })
  })
})
