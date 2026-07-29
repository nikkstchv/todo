// Механизм: command-based undo/redo для рабочей копии заметки.
// - В стеках хранятся операции (не снимки всей заметки), лимит 50.
// - Новое execute очищает redo; no-op в историю не попадает.
// - История живёт только в сессии редактора и не персистится.

import type { HistoryOperation } from '../../types/history'
import type { Note } from '../../types/note'
import { applyOperation, isNoOp, revertOperation } from './operations'

// Лимит стека undo: не храним бесконечную историю
const HISTORY_LIMIT = 50

// Храним копию операции (и вложенного todo), а не снимок всей заметки
function cloneOperation(operation: HistoryOperation): HistoryOperation {
  if (operation.type === 'add-todo' || operation.type === 'remove-todo') {
    return {
      ...operation,
      todo: { ...operation.todo },
    }
  }

  return { ...operation }
}

export class HistoryEngine {
  private readonly undoStack: HistoryOperation[] = []
  private readonly redoStack: HistoryOperation[] = []

  get canUndo(): boolean {
    return this.undoStack.length > 0
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0
  }

  execute(note: Note, operation: HistoryOperation): Note {
    // No-op не занимает слот истории и не сбрасывает redo
    if (isNoOp(operation)) {
      return note
    }

    const storedOperation = cloneOperation(operation)
    const nextNote = applyOperation(note, storedOperation)

    this.undoStack.push(storedOperation)
    if (this.undoStack.length > HISTORY_LIMIT) {
      this.undoStack.shift()
    }
    // Новая ветка правок делает redo неактуальным
    this.redoStack.length = 0

    return nextNote
  }

  undo(note: Note): Note {
    const operation = this.undoStack.pop()

    if (operation === undefined) {
      return note
    }

    const previousNote = revertOperation(note, operation)
    this.redoStack.push(operation)

    return previousNote
  }

  redo(note: Note): Note {
    const operation = this.redoStack.pop()

    if (operation === undefined) {
      return note
    }

    const nextNote = applyOperation(note, operation)
    this.undoStack.push(operation)

    return nextNote
  }

  clear(): void {
    this.undoStack.length = 0
    this.redoStack.length = 0
  }
}
