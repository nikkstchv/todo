import type { TodoItem } from './note'

export type HistoryOperation =
  | {
    type: 'change-title'
    previousTitle: string
    nextTitle: string
  }
  | {
    type: 'add-todo'
    todo: TodoItem
    index: number
  }
  | {
    type: 'remove-todo'
    todo: TodoItem
    index: number
  }
  | {
    type: 'change-todo-text'
    todoId: string
    previousText: string
    nextText: string
  }
  | {
    type: 'toggle-todo'
    todoId: string
    previousCompleted: boolean
    nextCompleted: boolean
  }
