export function getTodoRemovalFocusTarget(
  todoIds: readonly string[],
  removedTodoId: string,
): string {
  const removedIndex = todoIds.indexOf(removedTodoId)

  // Порядок: следующая → предыдущая → поле добавления новой задачи
  if (removedIndex === -1 || todoIds.length === 1) {
    return 'new-todo'
  }

  const targetTodoId = todoIds[removedIndex + 1] ?? todoIds[removedIndex - 1]
  return targetTodoId ? `todo-${targetTodoId}` : 'new-todo'
}
