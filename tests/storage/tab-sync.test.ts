import { describe, expect, it, vi } from 'vitest'

import type { Note } from '../../app/types/note'
import {
  applyNotesStorageEvent,
} from '../../app/utils/storage/tab-sync'
import { NOTES_STORAGE_KEY } from '../../app/utils/storage/persistence'

const note: Note = {
  id: 'note-1',
  title: 'Shopping',
  todos: [],
  createdAt: '2026-07-29T12:00:00.000Z',
  updatedAt: '2026-07-29T12:30:00.000Z',
}

describe('notes tab synchronization', () => {
  it('applies a valid external notes state', () => {
    const applyState = vi.fn()

    expect(applyNotesStorageEvent({
      key: NOTES_STORAGE_KEY,
      newValue: JSON.stringify({ version: 1, notes: [note] }),
    }, applyState)).toBe(true)
    expect(applyState).toHaveBeenCalledWith({
      version: 1,
      notes: [note],
    })
  })

  it('applies an empty state when the notes key is removed', () => {
    const applyState = vi.fn()

    expect(applyNotesStorageEvent({
      key: NOTES_STORAGE_KEY,
      newValue: null,
    }, applyState)).toBe(true)
    expect(applyState).toHaveBeenCalledWith({
      version: 1,
      notes: [],
    })
  })

  it.each([
    {
      name: 'another storage key',
      event: { key: 'another-key', newValue: '{}' },
    },
    {
      name: 'invalid JSON',
      event: { key: NOTES_STORAGE_KEY, newValue: '{not-json' },
    },
    {
      name: 'invalid state',
      event: {
        key: NOTES_STORAGE_KEY,
        newValue: JSON.stringify({ version: 1, notes: 'invalid' }),
      },
    },
    {
      name: 'unsupported version',
      event: {
        key: NOTES_STORAGE_KEY,
        newValue: JSON.stringify({ version: 2, notes: [] }),
      },
    },
  ])('safely ignores $name', ({ event }) => {
    const applyState = vi.fn()

    expect(applyNotesStorageEvent(event, applyState)).toBe(false)
    expect(applyState).not.toHaveBeenCalled()
  })
})
