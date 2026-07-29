// Механизм: группировка непрерывного текстового ввода в одну undo-операцию.
// - Debounce commit; flush фиксирует группу, но оставляет её активной.
// - Blur/finish закрывает группу; после commit previousValue сдвигается к current.

import type { HistoryOperation } from '../../types/history'

export type TextInputTarget =
  | {
    type: 'title'
  }
  | {
    type: 'todo'
    todoId: string
  }

interface TextInputGroup {
  target: TextInputTarget
  previousValue: string
  currentValue: string
}

interface TextInputHistoryGrouperOptions {
  delay: number
  onCommit: (operation: HistoryOperation) => void
}

function createTextOperation(
  target: TextInputTarget,
  previousValue: string,
  nextValue: string,
): HistoryOperation {
  if (target.type === 'title') {
    return {
      type: 'change-title',
      previousTitle: previousValue,
      nextTitle: nextValue,
    }
  }

  return {
    type: 'change-todo-text',
    todoId: target.todoId,
    previousText: previousValue,
    nextText: nextValue,
  }
}

// Группирует непрерывный ввод в одну undo-операцию через debounce
export class TextInputHistoryGrouper {
  private readonly delay: number
  private readonly onCommit: (operation: HistoryOperation) => void
  private activeGroup: TextInputGroup | undefined
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(options: TextInputHistoryGrouperOptions) {
    this.delay = Math.max(0, options.delay)
    this.onCommit = options.onCommit
  }

  focus(target: TextInputTarget, value: string): void {
    this.finishActiveGroup()
    this.activeGroup = {
      target: { ...target },
      previousValue: value,
      currentValue: value,
    }
  }

  input(value: string): void {
    if (this.activeGroup === undefined) {
      return
    }

    this.activeGroup.currentValue = value
    this.scheduleCommit()
  }

  blur(): void {
    // Blur закрывает группу: следующий focus начнёт новую цепочку
    this.finishActiveGroup()
  }

  flush(): void {
    // Flush фиксирует текущий ввод, но оставляет группу активной
    // (например, перед structural-операцией / undo без потери фокуса)
    this.commitCurrentGroup()
  }

  clear(): void {
    this.clearTimer()
    this.activeGroup = undefined
  }

  private scheduleCommit(): void {
    this.clearTimer()
    this.timer = setTimeout(() => {
      this.timer = undefined
      this.commitCurrentGroup()
    }, this.delay)
  }

  private commitCurrentGroup(): void {
    this.clearTimer()

    if (this.activeGroup === undefined) {
      return
    }

    const { target, previousValue, currentValue } = this.activeGroup
    if (previousValue !== currentValue) {
      this.onCommit(createTextOperation(target, previousValue, currentValue))
      // База следующей группы — уже закоммиченное значение, без смены focus
      this.activeGroup.previousValue = currentValue
    }
  }

  private finishActiveGroup(): void {
    this.commitCurrentGroup()
    this.activeGroup = undefined
  }

  private clearTimer(): void {
    if (this.timer === undefined) {
      return
    }

    clearTimeout(this.timer)
    this.timer = undefined
  }
}
