<script setup lang="ts">
import { nextTick } from 'vue'

import AppIcon from '~/components/base/AppIcon.vue'
import BaseTooltip from '~/components/base/BaseTooltip.vue'
import TodoItemEditor from '~/components/editor/TodoItemEditor.vue'
import type { Note } from '~/types/note'
import { getTodoRemovalFocusTarget } from '~/utils/editor/focus'

const props = defineProps<{
  note: Note
  titleError?: string
  todoErrors: Record<string, string>
  newTodoText: string
  newTodoError?: string
  canUndo: boolean
  canRedo: boolean
  isDirty: boolean
  isExistingNote: boolean
  saving: boolean
  saveDisabled?: boolean
}>()

const emit = defineEmits<{
  'update:title': [value: string]
  'update:todo-text': [todoId: string, value: string]
  'update:new-todo-text': [value: string]
  'focus:title': []
  'focus:todo': [todoId: string]
  'blur:text': []
  'add-todo': []
  'toggle-todo': [todoId: string]
  'remove-todo': [todoId: string]
  undo: []
  redo: []
  save: []
  cancel: []
  delete: []
}>()

async function removeTodo(todoId: string): Promise<void> {
  // Считаем цель фокуса до emit: после удаления id уже не будет в списке
  const focusTargetId = getTodoRemovalFocusTarget(
    props.note.todos.map(todo => todo.id),
    todoId,
  )

  emit('remove-todo', todoId)
  await nextTick()
  document.getElementById(focusTargetId)?.focus()
}
</script>

<template>
  <form
    class="note-editor"
    novalidate
    @submit.prevent="emit('save')"
  >
    <EditorToolbar
      :can-undo="canUndo"
      :can-redo="canRedo"
      :is-dirty="isDirty"
      :is-existing-note="isExistingNote"
      :saving="saving"
      :save-disabled="saveDisabled"
      @undo="emit('undo')"
      @redo="emit('redo')"
      @save="emit('save')"
      @cancel="emit('cancel')"
      @delete="emit('delete')"
    />

    <section
      class="note-editor__paper"
      aria-labelledby="note-main-heading"
    >
      <h2
        id="note-main-heading"
        class="visually-hidden"
      >
        Основное
      </h2>
      <BaseTextField
        id="note-title"
        class="note-editor__title"
        :model-value="note.title"
        label="Название заметки"
        hide-label
        plain
        :error="titleError"
        required
        autocomplete="off"
        placeholder="Название"
        @update:model-value="emit('update:title', $event)"
        @focus="emit('focus:title')"
        @blur="emit('blur:text')"
      />

      <section aria-labelledby="todos-heading">
        <div class="note-editor__section-header">
          <h2
            id="todos-heading"
            class="note-editor__section-title"
          >
            Задачи
          </h2>
          <span
            class="note-editor__count"
            :aria-label="`Всего задач: ${note.todos.length}`"
          >
            {{ note.todos.length }}
          </span>
        </div>

        <p
          v-if="note.todos.length === 0"
          class="note-editor__empty"
        >
          Пока нет задач — добавьте первую ниже.
        </p>
        <ol
          v-else
          class="note-editor__list"
        >
          <TodoItemEditor
            v-for="(todo, index) in note.todos"
            :key="todo.id"
            :todo="todo"
            :index="index"
            :error="todoErrors[todo.id]"
            @update:text="emit('update:todo-text', todo.id, $event)"
            @focus="emit('focus:todo', todo.id)"
            @blur="emit('blur:text')"
            @toggle="emit('toggle-todo', todo.id)"
            @remove="removeTodo(todo.id)"
          />
        </ol>

        <div class="note-editor__add">
          <BaseTextField
            id="new-todo"
            class="note-editor__add-field"
            :model-value="newTodoText"
            label="Новая задача"
            hide-label
            plain
            :error="newTodoError"
            autocomplete="off"
            placeholder="Новая задача"
            @update:model-value="emit('update:new-todo-text', $event)"
            @keydown.enter.prevent="emit('add-todo')"
          />
          <BaseTooltip label="Добавить задачу">
            <BaseButton
              variant="ghost"
              size="icon"
              aria-label="Добавить задачу"
              @click="emit('add-todo')"
            >
              <AppIcon
                name="plus"
                :size="18"
              />
            </BaseButton>
          </BaseTooltip>
        </div>
      </section>
    </section>
  </form>
</template>

<style scoped lang="scss">
@use "~/assets/scss/tokens" as *;

.note-editor {
  display: grid;
  gap: $space-3;
}

.note-editor__paper {
  display: grid;
  gap: $space-4;
  padding: $space-4;
  border: 1px solid $color-border;
  border-radius: $radius-lg;
  background: $color-paper;
  box-shadow: $shadow-card;
}

.note-editor__title :deep(.base-field__input) {
  font-size: $font-size-2xl;
  font-weight: $font-weight-bold;
  letter-spacing: -0.03em;
  line-height: $line-height-tight;
}

.note-editor__section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $space-3;
  margin-bottom: $space-3;
}

.note-editor__section-title {
  margin: 0;
  color: $color-text-muted;
  font-size: $font-size-sm;
  font-weight: $font-weight-medium;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.note-editor__count {
  min-width: 1.5rem;
  padding: 0.1rem 0.45rem;
  border-radius: $radius-pill;
  background: $color-primary-soft;
  color: $color-text-muted;
  font-size: $font-size-sm;
  font-weight: $font-weight-medium;
  text-align: center;
}

.note-editor__empty {
  margin: 0 0 $space-3;
  color: $color-text-subtle;
  font-size: $font-size-sm;
}

.note-editor__list {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
}

.note-editor__add {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: $space-1;
  margin-top: $space-2;
  padding-top: $space-2;
}

.note-editor__add-field :deep(.base-field__input) {
  color: $color-text-muted;
}

@media (min-width: $breakpoint-sm) {
  .note-editor__paper {
    padding: $space-6 $space-6 $space-5;
  }
}
</style>
