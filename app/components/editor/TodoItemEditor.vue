<script setup lang="ts">
import AppIcon from '~/components/base/AppIcon.vue'
import BaseTooltip from '~/components/base/BaseTooltip.vue'
import type { TodoItem } from '~/types/note'

defineProps<{
  todo: TodoItem
  index: number
  error?: string
}>()

const emit = defineEmits<{
  'update:text': [value: string]
  focus: []
  blur: []
  toggle: []
  remove: []
}>()
</script>

<template>
  <li
    class="todo-editor"
    :class="{ 'todo-editor--completed': todo.completed }"
  >
    <label class="todo-editor__checkbox">
      <input
        class="todo-editor__checkbox-input"
        :checked="todo.completed"
        type="checkbox"
        :aria-label="todo.completed
          ? `Отметить задачу ${index + 1} как невыполненную`
          : `Отметить задачу ${index + 1} как выполненную`"
        @change="emit('toggle')"
      >
      <span
        class="todo-editor__checkbox-visual"
        aria-hidden="true"
      >
        <AppIcon
          v-if="todo.completed"
          name="check"
          :size="12"
        />
      </span>
    </label>

    <BaseTextField
      :id="`todo-${todo.id}`"
      class="todo-editor__field"
      :model-value="todo.text"
      :label="`Задача ${index + 1}`"
      hide-label
      plain
      :error="error"
      autocomplete="off"
      @update:model-value="emit('update:text', $event)"
      @focus="emit('focus')"
      @blur="emit('blur')"
    />

    <BaseTooltip label="Удалить задачу">
      <BaseButton
        class="todo-editor__remove"
        variant="danger-ghost"
        size="icon"
        :aria-label="`Удалить задачу ${index + 1}`"
        @click="emit('remove')"
      >
        <AppIcon
          name="trash"
          :size="16"
        />
      </BaseButton>
    </BaseTooltip>
  </li>
</template>

<style scoped lang="scss">
@use "~/assets/scss/tokens" as *;

.todo-editor {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: start;
  gap: $space-2;
  padding: $space-2 0;
  border-bottom: 1px solid $color-border;
}

.todo-editor__checkbox {
  position: relative;
  display: grid;
  width: $control-height-small;
  height: $control-height-small;
  place-items: center;
  cursor: pointer;
}

.todo-editor__checkbox-input {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.todo-editor__checkbox-visual {
  display: grid;
  width: 1.25rem;
  height: 1.25rem;
  place-items: center;
  border: 1.5px solid $color-border-strong;
  border-radius: 50%;
  background: $color-surface;
  color: $color-primary-ink;
  transition:
    background-color $transition-fast,
    border-color $transition-fast;
}

.todo-editor__checkbox-input:checked + .todo-editor__checkbox-visual {
  border-color: $color-primary;
  background: $color-primary;
}

.todo-editor__checkbox-input:focus-visible + .todo-editor__checkbox-visual {
  outline: 3px solid $color-focus;
  outline-offset: 2px;
}

.todo-editor--completed :deep(.base-field__input) {
  color: $color-text-muted;
  text-decoration: line-through;
}

.todo-editor__remove {
  opacity: 0.65;

  &:hover,
  &:focus-visible {
    opacity: 1;
  }
}
</style>
