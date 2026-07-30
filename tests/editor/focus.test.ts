import { describe, expect, it } from 'vitest'

import { getTodoRemovalFocusTarget } from '../../app/utils/editor/focus'

describe('todo editor focus', () => {
  it('focuses the next todo after removing an item from the middle', () => {
    expect(getTodoRemovalFocusTarget(
      ['todo-1', 'todo-2', 'todo-3'],
      'todo-2',
    )).toBe('todo-todo-3')
  })

  it('focuses the previous todo after removing the last item', () => {
    expect(getTodoRemovalFocusTarget(
      ['todo-1', 'todo-2'],
      'todo-2',
    )).toBe('todo-todo-1')
  })

  it('focuses the new todo field after removing the only item', () => {
    expect(getTodoRemovalFocusTarget(['todo-1'], 'todo-1')).toBe('new-todo')
  })

  it('keeps focus in the new todo field for an unknown item', () => {
    expect(getTodoRemovalFocusTarget(['todo-1'], 'missing')).toBe('new-todo')
  })
})
