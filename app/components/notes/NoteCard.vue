<script setup lang="ts">
import { computed, useId } from 'vue'

import AppIcon from '~/components/base/AppIcon.vue'
import BaseTooltip from '~/components/base/BaseTooltip.vue'
import type { Note } from '~/types/note'

const props = defineProps<{
  note: Note
}>()

const emit = defineEmits<{
  delete: [note: Note]
}>()

const titleId = `note-card-${useId()}-title`
const visibleTodos = computed(() => props.note.todos.slice(0, 3))
const hiddenTodoCount = computed(() =>
  Math.max(0, props.note.todos.length - visibleTodos.value.length),
)

function getHiddenTodoLabel(count: number): string {
  const lastTwoDigits = count % 100
  const lastDigit = count % 10

  if (lastTwoDigits >= 11 && lastTwoDigits <= 14) {
    return `Ещё ${count} задач`
  }

  if (lastDigit === 1) {
    return `Ещё ${count} задача`
  }

  if (lastDigit >= 2 && lastDigit <= 4) {
    return `Ещё ${count} задачи`
  }

  return `Ещё ${count} задач`
}
</script>

<template>
  <article
    class="note-card"
    :aria-labelledby="titleId"
  >
    <h2
      :id="titleId"
      class="note-card__title"
    >
      <NuxtLink
        class="note-card__title-link"
        :to="`/notes/${note.id}`"
      >
        {{ note.title }}
      </NuxtLink>
    </h2>

    <ul
      v-if="visibleTodos.length > 0"
      class="note-card__todos"
    >
      <li
        v-for="todo in visibleTodos"
        :key="todo.id"
        class="note-card__todo"
        :class="{ 'note-card__todo--completed': todo.completed }"
      >
        <span
          class="note-card__check"
          :class="{ 'note-card__check--checked': todo.completed }"
          aria-hidden="true"
        >
          <AppIcon
            v-if="todo.completed"
            name="check"
            :size="12"
          />
        </span>
        <span class="note-card__todo-text">{{ todo.text }}</span>
        <span class="visually-hidden">
          {{ todo.completed ? `Выполнено: ${todo.text}` : `Не выполнено: ${todo.text}` }}
        </span>
      </li>
    </ul>
    <p
      v-else
      class="note-card__empty"
    >
      Задач пока нет
    </p>

    <p
      v-if="hiddenTodoCount > 0"
      class="note-card__hidden-count"
    >
      {{ getHiddenTodoLabel(hiddenTodoCount) }}
    </p>

    <footer class="note-card__actions">
      <BaseTooltip
        label="Удалить"
        placement="bottom"
      >
        <BaseButton
          class="note-card__delete"
          variant="danger-ghost"
          size="icon"
          :aria-label="`Удалить заметку «${note.title}»`"
          @click="emit('delete', note)"
        >
          <AppIcon
            name="trash"
            :size="16"
          />
        </BaseButton>
      </BaseTooltip>
    </footer>
  </article>
</template>

<style scoped lang="scss">
@use "~/assets/scss/tokens" as *;

.note-card {
  position: relative;
  display: flex;
  min-width: 0;
  min-height: 100%;
  flex-direction: column;
  padding: $space-4;
  border: 1px solid $color-border;
  border-radius: $radius-lg;
  background: $color-paper;
  box-shadow: $shadow-sm;
  cursor: pointer;
  transition:
    border-color $transition-base,
    box-shadow $transition-base,
    transform $transition-base;

  &:hover {
    border-color: $color-border-strong;
    box-shadow: $shadow-card;
    transform: translateY(-1px);
  }

  &:has(.note-card__title-link:focus-visible) {
    outline: 3px solid $color-focus;
    outline-offset: 2px;
  }
}

.note-card__title {
  margin-bottom: $space-3;
  font-size: $font-size-lg;
}

.note-card__title-link {
  color: $color-text;
  text-decoration: none;

  &::after {
    position: absolute;
    content: "";
    inset: 0;
    border-radius: inherit;
  }

  &:focus-visible {
    outline: none;
  }
}

.note-card__todos {
  display: grid;
  gap: $space-2;
  margin: 0;
  padding: 0;
  list-style: none;
}

.note-card__todo {
  display: grid;
  min-width: 0;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: $space-2;
  color: $color-text-muted;
  font-size: $font-size-sm;
}

.note-card__todo--completed .note-card__todo-text {
  text-decoration: line-through;
  opacity: 0.72;
}

.note-card__check {
  display: grid;
  width: 1rem;
  height: 1rem;
  margin-top: 0.15rem;
  place-items: center;
  border: 1.5px solid $color-border-strong;
  border-radius: 50%;
  background: $color-surface;
  color: $color-primary-ink;
}

.note-card__check--checked {
  border-color: $color-primary;
  background: $color-primary;
}

.note-card__todo-text {
  min-width: 0;
  overflow-wrap: anywhere;
}

.note-card__empty,
.note-card__hidden-count {
  color: $color-text-muted;
  font-size: $font-size-sm;
}

.note-card__empty {
  margin-bottom: 0;
}

.note-card__hidden-count {
  margin: $space-3 0 0;
  font-weight: $font-weight-medium;
}

.note-card__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  margin-top: auto;
  padding-top: $space-2;
  pointer-events: none;
}

.note-card__actions :deep(.base-tooltip) {
  position: relative;
  z-index: 1;
  pointer-events: auto;
}

.note-card__delete {
  opacity: 0.72;

  &:hover,
  &:focus-visible {
    opacity: 1;
  }
}
</style>
