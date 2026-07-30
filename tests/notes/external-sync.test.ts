import { describe, expect, it } from 'vitest'

import type { Note } from '../../app/types/note'
import {
  copyNoteAsNew,
  isNoteExternallyDeleted,
} from '../../app/utils/notes/external-sync'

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

describe('external note synchronization', () => {
  it('detects deletion of the open note without changing its working copy', () => {
    const workingCopy = structuredClone(note)

    expect(isNoteExternallyDeleted(note.id, [])).toBe(true)
    expect(workingCopy).toEqual(note)
  })

  it('does not report deletion while the open note remains in external state', () => {
    expect(isNoteExternallyDeleted(note.id, [{
      ...note,
      title: 'Changed in another tab',
    }])).toBe(false)
  })

  it('copies an externally deleted note under a new id and timestamp', () => {
    const copiedNote = copyNoteAsNew(note, {
      generateId: () => 'note-2',
      now: () => new Date('2026-07-29T16:00:00.000Z'),
    })

    expect(copiedNote).toEqual({
      ...note,
      id: 'note-2',
      createdAt: '2026-07-29T16:00:00.000Z',
      updatedAt: '2026-07-29T16:00:00.000Z',
    })
    expect(copiedNote.todos).not.toBe(note.todos)
    expect(copiedNote.todos[0]).not.toBe(note.todos[0])
  })
})
