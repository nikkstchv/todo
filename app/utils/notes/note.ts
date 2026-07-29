import type {
  CreateTodoInput,
  CreateTodoResult,
  IdGenerator,
  Note,
  NoteFactoryDependencies,
  NoteValidationError,
  NoteValidationResult,
  TodoItem,
} from '../../types/note'

export function normalizeText(value: string): string {
  return value.trim()
}

export function normalizeTodo(todo: TodoItem): TodoItem {
  return {
    ...todo,
    text: normalizeText(todo.text),
  }
}

export function normalizeNote(note: Note): Note {
  return {
    ...note,
    title: normalizeText(note.title),
    todos: note.todos.map(normalizeTodo),
  }
}

export function createEmptyNote(dependencies: NoteFactoryDependencies): Note {
  const timestamp = dependencies.now().toISOString()

  return {
    id: dependencies.generateId(),
    title: '',
    todos: [],
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}

export function createTodo(
  input: CreateTodoInput,
  dependencies: IdGenerator,
): CreateTodoResult {
  const text = normalizeText(input.text)

  if (text.length === 0) {
    return {
      success: false,
      error: {
        code: 'TODO_TEXT_REQUIRED',
        field: 'text',
      },
    }
  }

  return {
    success: true,
    todo: {
      id: dependencies.generateId(),
      text,
      completed: false,
    },
  }
}

export function validateNote(note: Note): NoteValidationResult {
  const normalizedNote = normalizeNote(note)
  const errors: NoteValidationError[] = []

  if (normalizedNote.title.length === 0) {
    errors.push({
      code: 'NOTE_TITLE_REQUIRED',
      field: 'title',
    })
  }

  for (const todo of normalizedNote.todos) {
    if (todo.text.length === 0) {
      errors.push({
        code: 'TODO_TEXT_REQUIRED',
        field: 'todoText',
        todoId: todo.id,
      })
    }
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
    }
  }

  return {
    valid: true,
    value: normalizedNote,
  }
}
