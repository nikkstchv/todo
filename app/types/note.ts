export interface TodoItem {
  id: string
  text: string
  completed: boolean
}

export interface Note {
  id: string
  title: string
  todos: TodoItem[]
  createdAt: string
  updatedAt: string
}

export interface CreateTodoInput {
  text: string
}

export interface IdGenerator {
  generateId: () => string
}

export interface Clock {
  now: () => Date
}

export interface NoteFactoryDependencies extends IdGenerator, Clock {}

export type NoteValidationError =
  | {
    code: 'NOTE_TITLE_REQUIRED'
    field: 'title'
  }
  | {
    code: 'TODO_TEXT_REQUIRED'
    field: 'todoText'
    todoId: string
  }

export type NoteValidationResult =
  | {
    valid: true
    value: Note
  }
  | {
    valid: false
    errors: NoteValidationError[]
  }

export type CreateTodoResult =
  | {
    success: true
    todo: TodoItem
  }
  | {
    success: false
    error: {
      code: 'TODO_TEXT_REQUIRED'
      field: 'text'
    }
  }
