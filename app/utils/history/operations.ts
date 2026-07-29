import type { HistoryOperation } from '../../types/history'
import type { Note, TodoItem } from '../../types/note'

function insertTodo(todos: TodoItem[], todo: TodoItem, index: number): TodoItem[] {
  const insertionIndex = Math.min(Math.max(index, 0), todos.length)

  return [
    ...todos.slice(0, insertionIndex),
    { ...todo },
    ...todos.slice(insertionIndex),
  ]
}

function removeTodo(todos: TodoItem[], todoId: string): TodoItem[] {
  return todos.filter(todo => todo.id !== todoId)
}

function updateTodo(
  todos: TodoItem[],
  todoId: string,
  update: (todo: TodoItem) => TodoItem,
): TodoItem[] {
  return todos.map(todo => todo.id === todoId ? update(todo) : todo)
}

export function applyOperation(note: Note, operation: HistoryOperation): Note {
  switch (operation.type) {
    case 'change-title':
      return {
        ...note,
        title: operation.nextTitle,
      }
    case 'add-todo':
      return {
        ...note,
        todos: insertTodo(note.todos, operation.todo, operation.index),
      }
    case 'remove-todo':
      return {
        ...note,
        todos: removeTodo(note.todos, operation.todo.id),
      }
    case 'change-todo-text':
      return {
        ...note,
        todos: updateTodo(note.todos, operation.todoId, todo => ({
          ...todo,
          text: operation.nextText,
        })),
      }
    case 'toggle-todo':
      return {
        ...note,
        todos: updateTodo(note.todos, operation.todoId, todo => ({
          ...todo,
          completed: operation.nextCompleted,
        })),
      }
  }
}

export function revertOperation(note: Note, operation: HistoryOperation): Note {
  switch (operation.type) {
    case 'change-title':
      return {
        ...note,
        title: operation.previousTitle,
      }
    case 'add-todo':
      return {
        ...note,
        todos: removeTodo(note.todos, operation.todo.id),
      }
    case 'remove-todo':
      return {
        ...note,
        todos: insertTodo(note.todos, operation.todo, operation.index),
      }
    case 'change-todo-text':
      return {
        ...note,
        todos: updateTodo(note.todos, operation.todoId, todo => ({
          ...todo,
          text: operation.previousText,
        })),
      }
    case 'toggle-todo':
      return {
        ...note,
        todos: updateTodo(note.todos, operation.todoId, todo => ({
          ...todo,
          completed: operation.previousCompleted,
        })),
      }
  }
}

export function isNoOp(operation: HistoryOperation): boolean {
  switch (operation.type) {
    case 'change-title':
      return operation.previousTitle === operation.nextTitle
    case 'change-todo-text':
      return operation.previousText === operation.nextText
    case 'toggle-todo':
      return operation.previousCompleted === operation.nextCompleted
    case 'add-todo':
    case 'remove-todo':
      return false
  }
}
