<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { storeToRefs } from 'pinia'

import AppIcon from '~/components/base/AppIcon.vue'
import BaseLinkButton from '~/components/base/BaseLinkButton.vue'
import BaseTooltip from '~/components/base/BaseTooltip.vue'
import ConfirmDialog from '~/components/base/ConfirmDialog.vue'
import EmptyState from '~/components/base/EmptyState.vue'
import NoteList from '~/components/notes/NoteList.vue'
import PersistenceErrorBanner from '~/components/notes/PersistenceErrorBanner.vue'
import type { Note } from '~/types/note'

useHead({
  title: 'Заметки',
})

const notesStore = useNotesStore()
const { initialized, notes, persistenceError } = storeToRefs(notesStore)

const noteToDelete = ref<Note | null>(null)

function requestDelete(note: Note): void {
  noteToDelete.value = note
}

function cancelDelete(): void {
  noteToDelete.value = null
}

async function confirmDelete(): Promise<void> {
  if (!noteToDelete.value) {
    return
  }

  const deletedNoteId = noteToDelete.value.id
  const deletedIndex = notes.value.findIndex(note => note.id === deletedNoteId)
  const result = notesStore.remove(deletedNoteId)

  if (!result.success) {
    return
  }

  noteToDelete.value = null

  await nextTick()

  const noteLinks = document.querySelectorAll<HTMLElement>(
    '.note-card__title-link',
  )
  const focusTarget = noteLinks[deletedIndex]
    ?? noteLinks[deletedIndex - 1]
    ?? document.querySelector<HTMLElement>('.notes-page__create')
  focusTarget?.focus()
}
</script>

<template>
  <main class="page notes-page">
    <header class="notes-page__header">
      <div class="notes-page__brand">
        <span
          class="notes-page__brand-icon"
          aria-hidden="true"
        >
          <AppIcon
            name="note"
            :size="22"
          />
        </span>
        <div>
          <h1 class="notes-page__title">
            Заметки
          </h1>
          <p class="notes-page__subtitle">
            Ведите заметки и списки дел
          </p>
        </div>
      </div>
      <BaseTooltip label="Создать заметку">
        <BaseLinkButton
          class="notes-page__create"
          to="/notes/new"
          size="icon"
          aria-label="Создать заметку"
        >
          <AppIcon
            name="compose"
            :size="18"
          />
        </BaseLinkButton>
      </BaseTooltip>
    </header>

    <PersistenceErrorBanner
      v-if="persistenceError"
      :error="persistenceError"
    />

    <p
      v-if="!initialized"
      class="notes-page__loading"
      role="status"
    >
      Загрузка заметок…
    </p>

    <EmptyState
      v-else-if="notes.length === 0"
      title="Заметок пока нет"
      description="Создайте первую заметку и добавьте в неё список задач."
    >
      <template #icon>
        <AppIcon
          name="note"
          :size="28"
        />
      </template>
      <BaseLinkButton
        to="/notes/new"
        aria-label="Создать заметку"
      >
        <AppIcon
          name="plus"
          :size="16"
        />
        Создать заметку
      </BaseLinkButton>
    </EmptyState>

    <NoteList
      v-else
      :notes="notes"
      @delete="requestDelete"
    />

    <ConfirmDialog
      :open="noteToDelete !== null"
      title="Удалить заметку?"
      :description="noteToDelete
        ? `Заметка «${noteToDelete.title}» и все её задачи будут удалены без возможности восстановления.`
        : ''"
      confirm-label="Удалить"
      destructive
      @confirm="confirmDelete"
      @cancel="cancelDelete"
    />
  </main>
</template>

<style scoped lang="scss">
@use "~/assets/scss/tokens" as *;

.notes-page {
  display: grid;
  gap: $space-6;
}

.notes-page__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $space-4;
}

.notes-page__brand {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: $space-3;
}

.notes-page__brand-icon {
  display: grid;
  width: 2.5rem;
  height: 2.5rem;
  flex: 0 0 auto;
  place-items: center;
  border-radius: $radius-md;
  background: $color-primary;
  color: $color-primary-ink;
  box-shadow: $shadow-sm;
}

.notes-page__title {
  margin: 0;
  font-size: $font-size-2xl;
}

.notes-page__subtitle {
  margin: $space-1 0 0;
  color: $color-text-muted;
  font-size: $font-size-sm;
}

.notes-page__loading {
  padding: $space-6;
  border-radius: $radius-lg;
  background: $color-surface;
  color: $color-text-muted;
  text-align: center;
  box-shadow: $shadow-sm;
}
</style>
