import { describe, expect, it } from 'vitest'

import type { Note } from '../../app/types/note'
import {
  createEmptyNote,
  createTodo,
  normalizeNote,
  validateNote,
} from '../../app/utils/notes/note'

const fixedDate = new Date('2026-07-29T12:00:00.000Z')

function createDependencies(ids: string[]) {
  let index = 0

  return {
    generateId: () => ids[index++] ?? `fallback-${index}`,
    now: () => new Date(fixedDate),
  }
}

describe('note domain', () => {
  it('creates empty notes with unique IDs and ISO dates', () => {
    const dependencies = createDependencies(['note-1', 'note-2'])

    const firstNote = createEmptyNote(dependencies)
    const secondNote = createEmptyNote(dependencies)

    expect(firstNote).toEqual({
      id: 'note-1',
      title: '',
      todos: [],
      createdAt: fixedDate.toISOString(),
      updatedAt: fixedDate.toISOString(),
    })
    expect(secondNote.id).toBe('note-2')
  })

  it('creates a todo with a unique ID and incomplete state', () => {
    const dependencies = createDependencies(['todo-1', 'todo-2'])

    const firstResult = createTodo({ text: '  Buy milk  ' }, dependencies)
    const secondResult = createTodo({ text: 'Buy bread' }, dependencies)

    expect(firstResult).toEqual({
      success: true,
      todo: {
        id: 'todo-1',
        text: 'Buy milk',
        completed: false,
      },
    })
    expect(secondResult).toEqual({
      success: true,
      todo: {
        id: 'todo-2',
        text: 'Buy bread',
        completed: false,
      },
    })
  })

  it('normalizes note title and todo text without mutating the source', () => {
    const source: Note = {
      id: 'note-1',
      title: '  Shopping  ',
      todos: [
        {
          id: 'todo-1',
          text: '  Buy milk  ',
          completed: false,
        },
      ],
      createdAt: fixedDate.toISOString(),
      updatedAt: fixedDate.toISOString(),
    }

    const normalized = normalizeNote(source)

    expect(normalized.title).toBe('Shopping')
    expect(normalized.todos[0]?.text).toBe('Buy milk')
    expect(normalized).not.toBe(source)
    expect(normalized.todos).not.toBe(source.todos)
    expect(normalized.todos[0]).not.toBe(source.todos[0])
    expect(source.title).toBe('  Shopping  ')
    expect(source.todos[0]?.text).toBe('  Buy milk  ')
  })

  it('rejects a note with a blank title using a stable error code', () => {
    const note = createEmptyNote(createDependencies(['note-1']))

    expect(validateNote(note)).toEqual({
      valid: false,
      errors: [
        {
          code: 'NOTE_TITLE_REQUIRED',
          field: 'title',
        },
      ],
    })
  })

  it('rejects creating a todo with blank text without consuming an ID', () => {
    let generatedIds = 0
    const dependencies = {
      generateId: () => {
        generatedIds += 1
        return `todo-${generatedIds}`
      },
      now: () => new Date(fixedDate),
    }

    const result = createTodo({ text: '   ' }, dependencies)

    expect(result).toEqual({
      success: false,
      error: {
        code: 'TODO_TEXT_REQUIRED',
        field: 'text',
      },
    })
    expect(generatedIds).toBe(0)
  })

  it('reports every blank todo without changing the note', () => {
    const note: Note = {
      id: 'note-1',
      title: 'Valid title',
      todos: [
        { id: 'todo-1', text: ' ', completed: false },
        { id: 'todo-2', text: '\n', completed: true },
      ],
      createdAt: fixedDate.toISOString(),
      updatedAt: fixedDate.toISOString(),
    }

    const result = validateNote(note)

    expect(result).toEqual({
      valid: false,
      errors: [
        {
          code: 'TODO_TEXT_REQUIRED',
          field: 'todoText',
          todoId: 'todo-1',
        },
        {
          code: 'TODO_TEXT_REQUIRED',
          field: 'todoText',
          todoId: 'todo-2',
        },
      ],
    })
    expect(note.todos.map(todo => todo.text)).toEqual([' ', '\n'])
  })

  it('accepts a valid note and returns a separate normalized value', () => {
    const note: Note = {
      id: 'note-1',
      title: '  Valid title  ',
      todos: [{ id: 'todo-1', text: '  Valid todo  ', completed: false }],
      createdAt: fixedDate.toISOString(),
      updatedAt: fixedDate.toISOString(),
    }

    const result = validateNote(note)

    expect(result).toEqual({
      valid: true,
      value: {
        ...note,
        title: 'Valid title',
        todos: [{ id: 'todo-1', text: 'Valid todo', completed: false }],
      },
    })
    expect(note.title).toBe('  Valid title  ')
    expect(note.todos[0]?.text).toBe('  Valid todo  ')
  })
})
