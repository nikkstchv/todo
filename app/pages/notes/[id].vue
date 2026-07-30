<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { storeToRefs } from 'pinia'

import AppIcon from '~/components/base/AppIcon.vue'
import BaseLinkButton from '~/components/base/BaseLinkButton.vue'
import ConfirmDialog from '~/components/base/ConfirmDialog.vue'
import EmptyState from '~/components/base/EmptyState.vue'
import NoteEditor from '~/components/editor/NoteEditor.vue'
import PersistenceErrorBanner from '~/components/notes/PersistenceErrorBanner.vue'
import { useKeyboardHistory } from '~/composables/useKeyboardHistory'
import { useNoteEditor } from '~/composables/useNoteEditor'

// Пересоздаём страницу при смене id, чтобы сбросить локальное состояние редактора
definePageMeta({
  key: route => route.fullPath,
})

const route = useRoute()
const routeParam = route.params.id
const routeId = typeof routeParam === 'string'
  ? routeParam
  : routeParam?.[0] ?? ''
const notesStore = useNotesStore()
const { persistenceError } = storeToRefs(notesStore)
const editor = useNoteEditor(routeId)
const {
  mode,
  status,
  note,
  newTodoText,
  newTodoError,
  saveStatus,
  saveError,
  draftError,
  draftToRestore,
  draftIsOlderThanSaved,
  externallyDeleted,
  isDirty,
  canUndo,
  canRedo,
  titleError,
  todoErrors,
} = editor

const cancelDialogOpen = ref(false)
const deleteDialogOpen = ref(false)
const draftDialogOpen = computed(() => draftToRestore.value !== null)
const draftDialogDescription = computed(() => (
  status.value === 'not-found'
    ? 'Заметка удалена, но найден локальный черновик. Восстановить его и сохранить как новую заметку или удалить черновик?'
    : draftIsOlderThanSaved.value
      ? 'Сохранённая заметка была изменена позже этого черновика. Можно восстановить более старый черновик или удалить его и продолжить с актуальной сохранённой версией.'
      : mode === 'create'
        ? 'Найден несохранённый черновик новой заметки. Восстановить его или удалить и начать заново?'
        : 'Найден несохранённый черновик. Восстановить его или удалить и продолжить с сохранённой версией?'
))
const modalOpen = computed(
  () => draftDialogOpen.value
    || cancelDialogOpen.value
    || deleteDialogOpen.value,
)
const visiblePersistenceError = computed(
  () => persistenceError.value ?? draftError.value,
)

useHead(() => ({
  title: mode === 'create'
    ? 'Новая заметка'
    : note.value.title.trim() || 'Заметка',
}))

useKeyboardHistory({
  canUndo,
  canRedo,
  // Под модалкой не перехватываем глобальный undo/redo
  disabled: modalOpen,
  undo: editor.undo,
  redo: editor.redo,
})

function focusElement(id: string): void {
  const element = document.getElementById(id)
  if (element instanceof HTMLElement) {
    element.focus()
  }
}

async function save(): Promise<void> {
  if (editor.save()) {
    await navigateTo('/')
    return
  }

  await focusFirstValidationError()
}

async function focusFirstValidationError(): Promise<void> {
  await nextTick()
  if (titleError.value) {
    focusElement('note-title')
    return
  }

  const firstInvalidTodoId = Object.keys(todoErrors.value)[0]
  if (firstInvalidTodoId) {
    focusElement(`todo-${firstInvalidTodoId}`)
  }
}

async function saveAsNew(): Promise<void> {
  if (editor.saveAsNew()) {
    await navigateTo('/')
    return
  }

  await focusFirstValidationError()
}

async function returnAfterExternalDeletion(): Promise<void> {
  // Отказ от рабочей копии: черновик внешнего удаления не должен пережить уход
  editor.discardChanges()
  await navigateTo('/')
}

async function requestCancel(): Promise<void> {
  if (isDirty.value) {
    cancelDialogOpen.value = true
    return
  }

  editor.discardChanges()
  await navigateTo('/')
}

async function confirmCancel(): Promise<void> {
  cancelDialogOpen.value = false
  editor.discardChanges()
  await navigateTo('/')
}

async function saveFromCancelDialog(): Promise<void> {
  cancelDialogOpen.value = false
  await save()
}

function requestDelete(): void {
  deleteDialogOpen.value = true
}

async function confirmDelete(): Promise<void> {
  if (!editor.deleteNote()) {
    deleteDialogOpen.value = false
    return
  }

  deleteDialogOpen.value = false
  await navigateTo('/')
}

function restoreDraft(): void {
  editor.restorePendingDraft()
}

function rejectDraft(): void {
  editor.rejectPendingDraft()
}
</script>

<template>
  <main class="page editor-page">
    <template v-if="status === 'not-found'">
      <EmptyState
        title="Заметка не найдена"
        description="Возможно, она была удалена или ссылка устарела."
      >
        <BaseLinkButton
          to="/"
        >
          Вернуться к заметкам
        </BaseLinkButton>
      </EmptyState>
    </template>

    <template v-else>
      <header class="editor-page__header">
        <button
          class="editor-page__back"
          type="button"
          @click="requestCancel"
        >
          <AppIcon
            name="chevron-left"
            :size="18"
          />
          <span>Заметки</span>
        </button>
        <h1 class="editor-page__title">
          {{ mode === 'create' ? 'Новая заметка' : 'Заметка' }}
        </h1>
      </header>

      <PersistenceErrorBanner
        v-if="visiblePersistenceError"
        :error="visiblePersistenceError"
      />

      <div
        v-if="externallyDeleted"
        class="editor-page__external-status"
        role="alert"
      >
        <div>
          <h2 class="editor-page__external-status-title">
            Заметка удалена в другой вкладке
          </h2>
          <p class="editor-page__external-status-description">
            Ваша рабочая копия сохранена как черновик. Обычное сохранение
            заблокировано, но изменения можно сохранить как новую заметку.
          </p>
        </div>
        <div class="editor-page__external-status-actions">
          <BaseButton @click="saveAsNew">
            Сохранить как новую
          </BaseButton>
          <BaseButton
            variant="secondary"
            @click="returnAfterExternalDeletion"
          >
            Вернуться на главную
          </BaseButton>
        </div>
      </div>

      <div
        v-if="saveError && !externallyDeleted"
        class="editor-page__error"
        role="alert"
      >
        {{ saveError }}
      </div>

      <NoteEditor
        :note="note"
        :title-error="titleError"
        :todo-errors="todoErrors"
        :new-todo-text="newTodoText"
        :new-todo-error="newTodoError"
        :can-undo="canUndo"
        :can-redo="canRedo"
        :is-dirty="isDirty"
        :is-existing-note="mode === 'edit' && !externallyDeleted"
        :saving="saveStatus === 'saving'"
        :save-disabled="externallyDeleted"
        @update:title="editor.setTitle"
        @update:todo-text="editor.setTodoText"
        @update:new-todo-text="editor.setNewTodoText"
        @focus:title="editor.focusTitle"
        @focus:todo="editor.focusTodo"
        @blur:text="editor.blurTextField"
        @add-todo="editor.addTodo"
        @toggle-todo="editor.toggleTodo"
        @remove-todo="editor.removeTodo"
        @undo="editor.undo"
        @redo="editor.redo"
        @save="save"
        @cancel="requestCancel"
        @delete="requestDelete"
      />
    </template>

    <ConfirmDialog
      :open="draftDialogOpen"
      title="Восстановить черновик?"
      :description="draftDialogDescription"
      confirm-label="Восстановить"
      cancel-label="Удалить черновик"
      autofocus-action="confirm"
      :close-on-escape="false"
      :close-on-backdrop="false"
      @confirm="restoreDraft"
      @cancel="rejectDraft"
    />

    <ConfirmDialog
      :open="cancelDialogOpen"
      title="Сохранить изменения?"
      description="В заметке есть несохранённые изменения."
      confirm-label="Сохранить"
      cancel-label="Отмена"
      extra-label="Не сохранять"
      extra-variant="danger"
      autofocus-action="confirm"
      :loading="saveStatus === 'saving'"
      @confirm="saveFromCancelDialog"
      @cancel="cancelDialogOpen = false"
      @extra="confirmCancel"
    />

    <ConfirmDialog
      :open="deleteDialogOpen"
      title="Удалить заметку?"
      :description="`Заметка «${note.title}» и все её задачи будут удалены без возможности восстановления.`"
      confirm-label="Удалить"
      destructive
      @confirm="confirmDelete"
      @cancel="deleteDialogOpen = false"
    />
  </main>
</template>

<style scoped lang="scss">
@use "~/assets/scss/tokens" as *;

.editor-page {
  display: grid;
  gap: $space-4;
  max-width: 48rem;
}

.editor-page__header {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: $space-3;
}

.editor-page__back {
  display: inline-flex;
  min-height: $control-height-small;
  align-items: center;
  gap: $space-1;
  margin: 0;
  padding: 0 $space-2 0 0;
  border: 0;
  background: transparent;
  color: $color-focus;
  font-size: $font-size-base;
  font-weight: $font-weight-medium;
  cursor: pointer;
  border-radius: $radius-sm;

  &:hover {
    color: $color-text;
  }
}

.editor-page__title {
  margin: 0;
  color: $color-text-muted;
  font-size: $font-size-sm;
  font-weight: $font-weight-medium;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.editor-page__error {
  padding: $space-3;
  border: 1px solid $color-danger;
  border-radius: $radius-md;
  background: $color-error-surface;
  color: $color-danger;
  font-weight: $font-weight-medium;
}

.editor-page__external-status {
  display: grid;
  gap: $space-4;
  padding: $space-3;
  border: 1px solid $color-danger;
  border-radius: $radius-md;
  background: $color-error-surface;
  color: $color-text;
}

.editor-page__external-status-title,
.editor-page__external-status-description {
  margin: 0;
}

.editor-page__external-status-title {
  color: $color-danger;
  font-size: $font-size-lg;
}

.editor-page__external-status-description {
  margin-top: $space-2;
}

.editor-page__external-status-actions {
  display: flex;
  flex-wrap: wrap;
  gap: $space-3;

  > * {
    flex: 1 1 100%;
  }
}

@media (min-width: $breakpoint-sm) {
  .editor-page__header {
    flex-direction: row;
    align-items: center;
    gap: $space-4;
  }

  .editor-page__external-status-actions > * {
    flex: 0 1 auto;
  }
}
</style>
