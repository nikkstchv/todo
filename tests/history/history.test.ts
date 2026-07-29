import { afterEach, describe, expect, it, vi } from 'vitest'

import type { HistoryOperation } from '../../app/types/history'
import type { Note, TodoItem } from '../../app/types/note'
import { HistoryEngine } from '../../app/utils/history/engine'
import {
  applyOperation,
  revertOperation,
} from '../../app/utils/history/operations'
import { TextInputHistoryGrouper } from '../../app/utils/history/text-input-group'

function createNote(overrides: Partial<Note> = {}): Note {
  return {
    id: 'note-1',
    title: 'Original title',
    todos: [
      { id: 'todo-1', text: 'First', completed: false },
      { id: 'todo-2', text: 'Second', completed: true },
    ],
    createdAt: '2026-07-29T12:00:00.000Z',
    updatedAt: '2026-07-29T12:00:00.000Z',
    ...overrides,
  }
}

describe('history operations', () => {
  it('applies and reverts a title change without mutating the source', () => {
    const source = createNote()
    const operation: HistoryOperation = {
      type: 'change-title',
      previousTitle: 'Original title',
      nextTitle: 'Updated title',
    }

    const applied = applyOperation(source, operation)
    const reverted = revertOperation(applied, operation)

    expect(applied.title).toBe('Updated title')
    expect(reverted).toEqual(source)
    expect(applied).not.toBe(source)
    expect(source.title).toBe('Original title')
  })

  it('applies and reverts adding a todo at its original position', () => {
    const source = createNote()
    const todo: TodoItem = { id: 'todo-new', text: 'Inserted', completed: false }
    const operation: HistoryOperation = {
      type: 'add-todo',
      todo,
      index: 1,
    }

    const applied = applyOperation(source, operation)
    const reverted = revertOperation(applied, operation)

    expect(applied.todos.map(item => item.id)).toEqual([
      'todo-1',
      'todo-new',
      'todo-2',
    ])
    expect(reverted).toEqual(source)
    expect(applied.todos).not.toBe(source.todos)
    expect(applied.todos[1]).not.toBe(todo)
  })

  it('applies and reverts removing a todo at its original position', () => {
    const source = createNote()
    const removedTodo = source.todos[0]

    expect(removedTodo).toBeDefined()

    const operation: HistoryOperation = {
      type: 'remove-todo',
      todo: removedTodo,
      index: 0,
    }

    const applied = applyOperation(source, operation)
    const reverted = revertOperation(applied, operation)

    expect(applied.todos.map(item => item.id)).toEqual(['todo-2'])
    expect(reverted).toEqual(source)
    expect(reverted.todos[0]).not.toBe(removedTodo)
  })

  it('applies and reverts changing todo text', () => {
    const source = createNote()
    const operation: HistoryOperation = {
      type: 'change-todo-text',
      todoId: 'todo-1',
      previousText: 'First',
      nextText: 'Changed',
    }

    const applied = applyOperation(source, operation)
    const reverted = revertOperation(applied, operation)

    expect(applied.todos[0]?.text).toBe('Changed')
    expect(reverted).toEqual(source)
    expect(source.todos[0]?.text).toBe('First')
  })

  it('applies and reverts toggling todo completion', () => {
    const source = createNote()
    const operation: HistoryOperation = {
      type: 'toggle-todo',
      todoId: 'todo-1',
      previousCompleted: false,
      nextCompleted: true,
    }

    const applied = applyOperation(source, operation)
    const reverted = revertOperation(applied, operation)

    expect(applied.todos[0]?.completed).toBe(true)
    expect(reverted).toEqual(source)
  })
})

describe('history engine', () => {
  it('undoes several operations in reverse order and redoes them', () => {
    const history = new HistoryEngine()
    let note = createNote()

    note = history.execute(note, {
      type: 'change-title',
      previousTitle: 'Original title',
      nextTitle: 'First title',
    })
    note = history.execute(note, {
      type: 'change-todo-text',
      todoId: 'todo-1',
      previousText: 'First',
      nextText: 'Changed',
    })

    note = history.undo(note)
    expect(note.title).toBe('First title')
    expect(note.todos[0]?.text).toBe('First')

    note = history.undo(note)
    expect(note.title).toBe('Original title')
    expect(history.canUndo).toBe(false)
    expect(history.canRedo).toBe(true)

    note = history.redo(note)
    note = history.redo(note)
    expect(note.title).toBe('First title')
    expect(note.todos[0]?.text).toBe('Changed')
    expect(history.canRedo).toBe(false)
  })

  it('clears redo after executing a new operation following undo', () => {
    const history = new HistoryEngine()
    let note = history.execute(createNote(), {
      type: 'change-title',
      previousTitle: 'Original title',
      nextTitle: 'Changed title',
    })

    note = history.undo(note)
    history.execute(note, {
      type: 'toggle-todo',
      todoId: 'todo-1',
      previousCompleted: false,
      nextCompleted: true,
    })

    expect(history.canRedo).toBe(false)
  })

  it('does not record operations whose old and new values are equal', () => {
    const history = new HistoryEngine()
    const source = createNote()

    const result = history.execute(source, {
      type: 'change-title',
      previousTitle: 'Original title',
      nextTitle: 'Original title',
    })

    expect(result).toBe(source)
    expect(history.canUndo).toBe(false)
  })

  it('keeps only the latest 50 operations', () => {
    const history = new HistoryEngine()
    let note = createNote({ title: 'Title 0' })

    for (let index = 1; index <= 51; index += 1) {
      note = history.execute(note, {
        type: 'change-title',
        previousTitle: `Title ${index - 1}`,
        nextTitle: `Title ${index}`,
      })
    }

    for (let index = 0; index < 50; index += 1) {
      note = history.undo(note)
    }

    expect(note.title).toBe('Title 1')
    expect(history.canUndo).toBe(false)
  })

  it('clears undo and redo stacks', () => {
    const history = new HistoryEngine()
    const changed = history.execute(createNote(), {
      type: 'change-title',
      previousTitle: 'Original title',
      nextTitle: 'Changed title',
    })

    history.undo(changed)
    history.clear()

    expect(history.canUndo).toBe(false)
    expect(history.canRedo).toBe(false)
  })
})

describe('text input history grouping', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('commits continuous input as one operation on blur', () => {
    const operations: HistoryOperation[] = []
    const grouper = new TextInputHistoryGrouper({
      delay: 500,
      onCommit: operation => operations.push(operation),
    })

    grouper.focus({ type: 'title' }, 'Original')
    grouper.input('O')
    grouper.input('On')
    grouper.input('One')
    grouper.blur()

    expect(operations).toEqual([
      {
        type: 'change-title',
        previousTitle: 'Original',
        nextTitle: 'One',
      },
    ])
  })

  it('splits input into two operations after the configured pause', () => {
    vi.useFakeTimers()
    const operations: HistoryOperation[] = []
    const grouper = new TextInputHistoryGrouper({
      delay: 500,
      onCommit: operation => operations.push(operation),
    })

    grouper.focus({ type: 'todo', todoId: 'todo-1' }, 'First')
    grouper.input('First edit')
    vi.advanceTimersByTime(500)
    grouper.input('Second edit')
    vi.advanceTimersByTime(500)

    expect(operations).toEqual([
      {
        type: 'change-todo-text',
        todoId: 'todo-1',
        previousText: 'First',
        nextText: 'First edit',
      },
      {
        type: 'change-todo-text',
        todoId: 'todo-1',
        previousText: 'First edit',
        nextText: 'Second edit',
      },
    ])
  })

  it('commits the current group when focus switches to another field', () => {
    const operations: HistoryOperation[] = []
    const grouper = new TextInputHistoryGrouper({
      delay: 500,
      onCommit: operation => operations.push(operation),
    })

    grouper.focus({ type: 'title' }, 'Original')
    grouper.input('Changed')
    grouper.focus({ type: 'todo', todoId: 'todo-1' }, 'First')

    expect(operations).toEqual([
      {
        type: 'change-title',
        previousTitle: 'Original',
        nextTitle: 'Changed',
      },
    ])
  })

  it('flushes pending input before undo or redo and ignores no-op groups', () => {
    const operations: HistoryOperation[] = []
    const grouper = new TextInputHistoryGrouper({
      delay: 500,
      onCommit: operation => operations.push(operation),
    })

    grouper.focus({ type: 'title' }, 'Original')
    grouper.input('Changed')
    grouper.flush()
    grouper.focus({ type: 'title' }, 'Changed')
    grouper.blur()

    expect(operations).toHaveLength(1)
    expect(operations[0]).toEqual({
      type: 'change-title',
      previousTitle: 'Original',
      nextTitle: 'Changed',
    })
  })
})
