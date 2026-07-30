// Механизм: реакция редактора на изменения списка заметок из другой вкладки.
// - isNoteExternallyDeleted: заметка пропала из store → внешнее удаление.
// - copyNoteAsNew: «Сохранить как новую» с новым id и свежими timestamps.

import type {
  Note,
  NoteFactoryDependencies,
} from '../../types/note'

export function isNoteExternallyDeleted(
  noteId: string,
  savedNotes: readonly Note[],
): boolean {
  return !savedNotes.some(note => note.id === noteId)
}

export function copyNoteAsNew(
  note: Note,
  dependencies: NoteFactoryDependencies,
): Note {
  const timestamp = dependencies.now().toISOString()

  return {
    ...note,
    id: dependencies.generateId(),
    todos: note.todos.map(todo => ({ ...todo })),
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}
