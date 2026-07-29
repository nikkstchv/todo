import { describe, expect, it } from 'vitest'

import type { EditorDraftV1 } from '../../app/types/draft'
import type { Note } from '../../app/types/note'
import {
  CREATE_DRAFT_SESSION_KEY,
  draftStorageKey,
  findMatchingDraft,
  isDraftOlderThanNote,
  isDraftStorageKey,
  LEGACY_DRAFT_STORAGE_KEY,
  loadDraft,
  removeDraft,
  restoreDraftNote,
  saveDraft,
} from '../../app/utils/drafts/persistence'
import {
  createDraftWebStorageAdapter,
  type DraftStorageLike,
} from '../../app/utils/drafts/web-storage'

const draft: EditorDraftV1 = {
  version: 1,
  key: 'note-1',
  sourceNoteId: 'note-1',
  note: {
    id: 'note-1',
    title: '',
    todos: [
      {
        id: 'todo-1',
        text: '',
        completed: false,
      },
    ],
    createdAt: '2026-07-29T12:00:00.000Z',
    updatedAt: '2026-07-29T12:30:00.000Z',
  },
  updatedAt: '2026-07-29T12:45:00.000Z',
}

function createMemoryStorage(initialEntries?: Record<string, string>): {
  storage: DraftStorageLike
  values: Map<string, string>
} {
  const values = new Map<string, string>(Object.entries(initialEntries ?? {}))

  return {
    values,
    storage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => {
        values.set(key, value)
      },
      removeItem: (key) => {
        values.delete(key)
      },
    },
  }
}

describe('draft persistence', () => {
  it('round-trips a draft including temporarily invalid editor fields', () => {
    const { storage, values } = createMemoryStorage()
    const adapter = createDraftWebStorageAdapter(storage)

    expect(saveDraft(adapter, draft)).toEqual({ success: true })
    expect(values.has(draftStorageKey('note-1'))).toBe(true)
    expect(loadDraft(adapter, { mode: 'edit', noteId: 'note-1' })).toEqual({
      draft,
      error: null,
    })
  })

  it('round-trips a creation draft whose stable key differs from its note id', () => {
    const { storage } = createMemoryStorage()
    const adapter = createDraftWebStorageAdapter(storage)
    const creationDraft: EditorDraftV1 = {
      ...draft,
      key: CREATE_DRAFT_SESSION_KEY,
      sourceNoteId: null,
    }

    expect(saveDraft(adapter, creationDraft)).toEqual({ success: true })
    expect(loadDraft(adapter, {
      mode: 'create',
      sessionKey: CREATE_DRAFT_SESSION_KEY,
    })).toEqual({
      draft: creationDraft,
      error: null,
    })
  })

  it('keeps drafts for different sessions in separate storage keys', () => {
    const { storage, values } = createMemoryStorage()
    const adapter = createDraftWebStorageAdapter(storage)
    const secondDraft: EditorDraftV1 = {
      ...draft,
      key: 'note-2',
      sourceNoteId: 'note-2',
      note: {
        ...draft.note,
        id: 'note-2',
        title: 'Second',
      },
    }

    expect(saveDraft(adapter, draft)).toEqual({ success: true })
    expect(saveDraft(adapter, secondDraft)).toEqual({ success: true })

    expect(values.size).toBe(2)
    expect(loadDraft(adapter, { mode: 'edit', noteId: 'note-1' }).draft).toEqual(draft)
    expect(loadDraft(adapter, { mode: 'edit', noteId: 'note-2' }).draft).toEqual(secondDraft)
  })

  it('migrates a matching legacy draft into the session key', () => {
    const { storage, values } = createMemoryStorage({
      [LEGACY_DRAFT_STORAGE_KEY]: JSON.stringify(draft),
    })
    const adapter = createDraftWebStorageAdapter(storage)

    expect(loadDraft(adapter, { mode: 'edit', noteId: 'note-1' })).toEqual({
      draft,
      error: null,
    })
    expect(values.has(draftStorageKey('note-1'))).toBe(true)
    expect(values.has(LEGACY_DRAFT_STORAGE_KEY)).toBe(false)
  })

  it('does not migrate a legacy draft that belongs to another session', () => {
    const { storage, values } = createMemoryStorage({
      [LEGACY_DRAFT_STORAGE_KEY]: JSON.stringify(draft),
    })
    const adapter = createDraftWebStorageAdapter(storage)

    expect(loadDraft(adapter, { mode: 'edit', noteId: 'note-2' })).toEqual({
      draft: null,
      error: null,
    })
    expect(values.has(LEGACY_DRAFT_STORAGE_KEY)).toBe(true)
    expect(values.has(draftStorageKey('note-2'))).toBe(false)
  })

  it('returns no draft when the key is absent', () => {
    const { storage } = createMemoryStorage()

    expect(loadDraft(createDraftWebStorageAdapter(storage), {
      mode: 'edit',
      noteId: 'note-1',
    })).toEqual({
      draft: null,
      error: null,
    })
  })

  it.each([
    ['invalid JSON', '{not-json', 'INVALID_JSON'],
    ['invalid structure', JSON.stringify({ ...draft, note: { ...draft.note, todos: 'no' } }), 'INVALID_STATE'],
    ['unknown version', JSON.stringify({ ...draft, version: 2 }), 'UNSUPPORTED_VERSION'],
  ] as const)('safely ignores %s', (_, storedValue, errorCode) => {
    const { storage } = createMemoryStorage({
      [draftStorageKey('note-1')]: storedValue,
    })

    expect(loadDraft(createDraftWebStorageAdapter(storage), {
      mode: 'edit',
      noteId: 'note-1',
    })).toEqual({
      draft: null,
      error: { code: errorCode },
    })
  })

  it('matches a draft only to its edit note or creation session', () => {
    expect(findMatchingDraft(draft, { mode: 'edit', noteId: 'note-1' })).toEqual(draft)
    expect(findMatchingDraft(draft, { mode: 'edit', noteId: 'note-2' })).toBeNull()

    const creationDraft: EditorDraftV1 = {
      ...draft,
      key: CREATE_DRAFT_SESSION_KEY,
      sourceNoteId: null,
    }

    expect(findMatchingDraft(creationDraft, {
      mode: 'create',
      sessionKey: CREATE_DRAFT_SESSION_KEY,
    })).toEqual(creationDraft)
    expect(findMatchingDraft(creationDraft, {
      mode: 'create',
      sessionKey: 'creation-session-2',
    })).toBeNull()
    expect(findMatchingDraft(creationDraft, { mode: 'edit', noteId: 'note-1' })).toBeNull()
  })

  it('detects when a saved note is newer than its draft', () => {
    expect(isDraftOlderThanNote(draft, {
      ...draft.note,
      updatedAt: '2026-07-29T12:46:00.000Z',
    })).toBe(true)
    expect(isDraftOlderThanNote(draft, {
      ...draft.note,
      updatedAt: draft.updatedAt,
    })).toBe(false)
    expect(isDraftOlderThanNote(draft, {
      ...draft.note,
      updatedAt: '2026-07-29T12:44:00.000Z',
    })).toBe(false)
  })

  it('removes a rejected, saved, or cancelled draft', () => {
    const { storage, values } = createMemoryStorage({
      [draftStorageKey('note-1')]: JSON.stringify(draft),
      [LEGACY_DRAFT_STORAGE_KEY]: JSON.stringify(draft),
    })
    const adapter = createDraftWebStorageAdapter(storage)

    expect(removeDraft(adapter, 'note-1')).toEqual({ success: true })
    expect(values.has(draftStorageKey('note-1'))).toBe(false)
    expect(values.has(LEGACY_DRAFT_STORAGE_KEY)).toBe(false)
  })

  it('identifies draft storage keys including legacy', () => {
    expect(isDraftStorageKey(LEGACY_DRAFT_STORAGE_KEY)).toBe(true)
    expect(isDraftStorageKey(draftStorageKey('note-1'))).toBe(true)
    expect(isDraftStorageKey('todo-notes:state')).toBe(false)
  })

  it('restores an independent note copy without history data', () => {
    const restored = restoreDraftNote(draft)

    expect(restored).toEqual(draft.note)
    expect(restored).not.toBe(draft.note)
    expect(restored.todos[0]).not.toBe(draft.note.todos[0])
    expect('history' in restored).toBe(false)
  })

  it('rejects duplicate identifiers and invalid dates', () => {
    const invalidNote: Note = {
      ...draft.note,
      todos: [
        ...draft.note.todos,
        { ...draft.note.todos[0] },
      ],
    }
    const invalidDraft = {
      ...draft,
      note: invalidNote,
      updatedAt: 'not-a-date',
    }
    const { storage } = createMemoryStorage({
      [draftStorageKey('note-1')]: JSON.stringify(invalidDraft),
    })

    expect(loadDraft(createDraftWebStorageAdapter(storage), {
      mode: 'edit',
      noteId: 'note-1',
    })).toEqual({
      draft: null,
      error: { code: 'INVALID_STATE' },
    })
  })

  it('reports storage failures without throwing', () => {
    const adapter = createDraftWebStorageAdapter({
      getItem: () => {
        throw new Error('Access denied')
      },
      setItem: () => {
        throw new Error('Quota exceeded')
      },
      removeItem: () => {
        throw new Error('Access denied')
      },
    })

    expect(loadDraft(adapter, { mode: 'edit', noteId: 'note-1' })).toEqual({
      draft: null,
      error: { code: 'STORAGE_READ_FAILED' },
    })
    expect(saveDraft(adapter, draft)).toEqual({
      success: false,
      error: { code: 'STORAGE_WRITE_FAILED' },
    })
    expect(removeDraft(adapter, 'note-1')).toEqual({
      success: false,
      error: { code: 'STORAGE_WRITE_FAILED' },
    })
  })
})
