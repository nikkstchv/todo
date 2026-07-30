// Механизм: глобальные хоткеи undo/redo истории заметки.
// - Ctrl/Cmd+Z и Ctrl+Y / Cmd+Shift+Z вне editable-полей.
// - Внутри input/textarea не перехватываем — нативный undo браузера.

import { onBeforeUnmount, onMounted, toValue } from 'vue'

import type { MaybeRefOrGetter } from 'vue'

interface KeyboardHistoryOptions {
  canUndo: MaybeRefOrGetter<boolean>
  canRedo: MaybeRefOrGetter<boolean>
  disabled?: MaybeRefOrGetter<boolean>
  undo: () => void
  redo: () => void
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return false
  }

  return target.closest(
    'input, textarea, select, [contenteditable]:not([contenteditable="false"])',
  ) !== null
}

export function useKeyboardHistory(options: KeyboardHistoryOptions): void {
  function handleKeydown(event: KeyboardEvent): void {
    // Внутри полей ввода не перехватываем Ctrl/Cmd+Z/Y —
    // оставляем нативный undo/redo браузера
    if (
      event.defaultPrevented
      || toValue(options.disabled ?? false)
      || isEditableTarget(event.target)
      || event.altKey
      || (!event.ctrlKey && !event.metaKey)
    ) {
      return
    }

    const key = event.key.toLowerCase()
    const isRedo = (key === 'z' && event.shiftKey)
      || (key === 'y' && event.ctrlKey && !event.metaKey)
    const isUndo = key === 'z' && !event.shiftKey

    if (isRedo && toValue(options.canRedo)) {
      event.preventDefault()
      options.redo()
    }
    else if (isUndo && toValue(options.canUndo)) {
      event.preventDefault()
      options.undo()
    }
  }

  onMounted(() => window.addEventListener('keydown', handleKeydown))
  onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))
}
