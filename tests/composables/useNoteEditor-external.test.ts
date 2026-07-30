import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Note } from '../../app/types/note'
import type { StorageAdapter } from '../../app/types/storage'
import { useNoteEditor } from '../../app/composables/useNoteEditor'
import { createNotesStoreDefinition } from '../../app/stores/notes'
import { draftStorageKey } from '../../app/utils/drafts/persistence'

const note: Note = {
  id: 'note-1',
  title: 'Shopping',
  todos: [
    {
      id: 'todo-1',
      text: 'Buy milk',
      completed: false,
    },
  ],
  createdAt: '2026-07-29T12:00:00.000Z',
  updatedAt: '2026-07-29T12:30:00.000Z',
}

describe('note editor external deletion', () => {
  const draftValues = new Map<string, string>()

  beforeEach(() => {
    setActivePinia(createPinia())
    draftValues.clear()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => draftValues.get(key) ?? null,
      setItem: (key: string, value: string) => {
        draftValues.set(key, value)
      },
      removeItem: (key: string) => {
        draftValues.delete(key)
      },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('keeps the working copy, blocks overwrite and saves it as a new note', async () => {
    const storage: StorageAdapter = {
      read: () => ({
        success: true,
        value: JSON.stringify({ version: 1, notes: [note] }),
      }),
      write: () => ({ success: true }),
    }
    const useStore = createNotesStoreDefinition({
      storage,
      now: () => new Date('2026-07-29T16:00:00.000Z'),
    })
    const notesStore = useStore()
    notesStore.initialize()
    vi.stubGlobal('useNotesStore', () => notesStore)
    const editor = useNoteEditor(note.id)
    const workingCopy: Note = {
      ...editor.note.value,
      todos: editor.note.value.todos.map(todo => ({ ...todo })),
    }

    notesStore.applyExternalState({ version: 1, notes: [] })
    await nextTick()

    expect(editor.externallyDeleted.value).toBe(true)
    expect(editor.note.value).toEqual(workingCopy)
    expect(editor.save()).toBe(false)
    expect(draftValues.has(draftStorageKey(note.id))).toBe(true)

    expect(editor.saveAsNew()).toBe(true)
    expect(notesStore.notes).toHaveLength(1)
    expect(notesStore.notes[0]).toMatchObject({
      title: note.title,
      todos: note.todos,
    })
    expect(notesStore.notes[0]?.id).not.toBe(note.id)
    expect(draftValues.has(draftStorageKey(note.id))).toBe(false)

    // Watcher на notes не должен снова пометить сессию как внешнее удаление
    // после успешного «Сохранить как новую».
    await nextTick()
    expect(editor.externallyDeleted.value).toBe(false)
    expect(draftValues.has(draftStorageKey(note.id))).toBe(false)
  })

  it('removes the local draft when discarding after external deletion', async () => {
    const storage: StorageAdapter = {
      read: () => ({
        success: true,
        value: JSON.stringify({ version: 1, notes: [note] }),
      }),
      write: () => ({ success: true }),
    }
    const useStore = createNotesStoreDefinition({
      storage,
      now: () => new Date('2026-07-29T16:00:00.000Z'),
    })
    const notesStore = useStore()
    notesStore.initialize()
    vi.stubGlobal('useNotesStore', () => notesStore)
    const editor = useNoteEditor(note.id)

    notesStore.applyExternalState({ version: 1, notes: [] })
    await nextTick()

    expect(editor.externallyDeleted.value).toBe(true)
    expect(draftValues.has(draftStorageKey(note.id))).toBe(true)

    editor.discardChanges()

    expect(draftValues.has(draftStorageKey(note.id))).toBe(false)
  })

  it('offers a matching draft when the note is already missing after reload', () => {
    draftValues.set(draftStorageKey(note.id), JSON.stringify({
      version: 1,
      key: note.id,
      sourceNoteId: note.id,
      note: {
        ...note,
        title: 'Draft shopping',
      },
      updatedAt: '2026-07-29T15:00:00.000Z',
    }))

    const storage: StorageAdapter = {
      read: () => ({
        success: true,
        value: JSON.stringify({ version: 1, notes: [] }),
      }),
      write: () => ({ success: true }),
    }
    const useStore = createNotesStoreDefinition({
      storage,
      now: () => new Date('2026-07-29T16:00:00.000Z'),
    })
    const notesStore = useStore()
    notesStore.initialize()
    vi.stubGlobal('useNotesStore', () => notesStore)

    const editor = useNoteEditor(note.id)

    expect(editor.status.value).toBe('not-found')
    expect(editor.draftToRestore.value).toMatchObject({
      key: note.id,
      note: { title: 'Draft shopping' },
    })

    editor.restorePendingDraft()

    expect(editor.status.value).toBe('ready')
    expect(editor.externallyDeleted.value).toBe(true)
    expect(editor.note.value.title).toBe('Draft shopping')
    expect(editor.save()).toBe(false)
    expect(editor.saveAsNew()).toBe(true)
    expect(notesStore.notes).toHaveLength(1)
    expect(notesStore.notes[0]).toMatchObject({
      title: 'Draft shopping',
      todos: note.todos,
    })
    expect(notesStore.notes[0]?.id).not.toBe(note.id)
    expect(draftValues.has(draftStorageKey(note.id))).toBe(false)
  })
})
