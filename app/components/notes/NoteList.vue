<script setup lang="ts">
import type { Note } from '~/types/note'
import NoteCard from '~/components/notes/NoteCard.vue'

defineProps<{
  notes: Note[]
}>()

const emit = defineEmits<{
  delete: [note: Note]
}>()
</script>

<template>
  <section aria-labelledby="notes-list-title">
    <h2
      id="notes-list-title"
      class="visually-hidden"
    >
      Список заметок
    </h2>
    <div class="note-list">
      <NoteCard
        v-for="note in notes"
        :key="note.id"
        :note="note"
        @delete="emit('delete', $event)"
      />
    </div>
  </section>
</template>

<style scoped lang="scss">
@use "~/assets/scss/tokens" as *;

.note-list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: $space-3;
}

@media (min-width: $breakpoint-md) {
  .note-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: $breakpoint-lg) {
  .note-list {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
