import { afterEach, describe, expect, it, vi } from 'vitest'

import type { DraftSnapshot } from '../../app/types/draft'
import { DraftManager } from '../../app/utils/drafts/manager'
import { draftStorageKey } from '../../app/utils/drafts/persistence'
import {
  createDraftWebStorageAdapter,
  type DraftStorageLike,
} from '../../app/utils/drafts/web-storage'

function createMemoryStorage(): {
  storage: DraftStorageLike
  values: Map<string, string>
} {
  const values = new Map<string, string>()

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

function createSnapshot(title: string): DraftSnapshot {
  return {
    key: 'note-1',
    sourceNoteId: 'note-1',
    note: {
      id: 'note-1',
      title,
      todos: [],
      createdAt: '2026-07-29T12:00:00.000Z',
      updatedAt: '2026-07-29T12:30:00.000Z',
    },
  }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('DraftManager', () => {
  it('writes once after the debounce delay', () => {
    vi.useFakeTimers()
    const setItem = vi.fn()
    const manager = new DraftManager({
      storage: createDraftWebStorageAdapter({
        getItem: () => null,
        setItem,
        removeItem: vi.fn(),
      }),
      sessionKey: 'note-1',
      delay: 500,
      now: () => new Date('2026-07-29T13:00:00.000Z'),
      getSnapshot: () => createSnapshot('Changed'),
    })

    manager.scheduleSave()
    manager.scheduleSave()
    vi.advanceTimersByTime(499)
    expect(setItem).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(setItem).toHaveBeenCalledTimes(1)
    expect(setItem).toHaveBeenCalledWith(
      draftStorageKey('note-1'),
      expect.any(String),
    )
  })

  it('writes the latest working copy instead of an earlier pending value', () => {
    vi.useFakeTimers()
    const { storage, values } = createMemoryStorage()
    let title = 'First'
    const manager = new DraftManager({
      storage: createDraftWebStorageAdapter(storage),
      sessionKey: 'note-1',
      delay: 500,
      now: () => new Date('2026-07-29T13:00:00.000Z'),
      getSnapshot: () => createSnapshot(title),
    })

    manager.scheduleSave()
    title = 'Latest'
    manager.scheduleSave()
    vi.advanceTimersByTime(500)

    expect(JSON.parse(values.get(draftStorageKey('note-1')) ?? '')).toMatchObject({
      note: { title: 'Latest' },
    })
  })

  it('flushes a pending draft synchronously and cancels its timer', () => {
    vi.useFakeTimers()
    const setItem = vi.fn()
    const manager = new DraftManager({
      storage: createDraftWebStorageAdapter({
        getItem: () => null,
        setItem,
        removeItem: vi.fn(),
      }),
      sessionKey: 'note-1',
      delay: 500,
      now: () => new Date('2026-07-29T13:00:00.000Z'),
      getSnapshot: () => createSnapshot('Changed'),
    })

    manager.scheduleSave()

    expect(manager.flush()).toEqual({ success: true })
    expect(setItem).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(500)
    expect(setItem).toHaveBeenCalledTimes(1)
  })

  it('does not persist an unchanged working copy', () => {
    vi.useFakeTimers()
    const setItem = vi.fn()
    const removeItem = vi.fn()
    const manager = new DraftManager({
      storage: createDraftWebStorageAdapter({
        getItem: () => null,
        setItem,
        removeItem,
      }),
      sessionKey: 'note-1',
      delay: 500,
      now: () => new Date('2026-07-29T13:00:00.000Z'),
      getSnapshot: () => null,
    })

    manager.scheduleSave()
    vi.advanceTimersByTime(500)

    expect(setItem).not.toHaveBeenCalled()
    expect(removeItem).toHaveBeenCalledWith(draftStorageKey('note-1'))
  })

  it('cancels pending work when disposed', () => {
    vi.useFakeTimers()
    const setItem = vi.fn()
    const manager = new DraftManager({
      storage: createDraftWebStorageAdapter({
        getItem: () => null,
        setItem,
        removeItem: vi.fn(),
      }),
      sessionKey: 'note-1',
      delay: 500,
      now: () => new Date('2026-07-29T13:00:00.000Z'),
      getSnapshot: () => createSnapshot('Changed'),
    })

    manager.scheduleSave()
    manager.dispose()
    vi.advanceTimersByTime(500)

    expect(setItem).not.toHaveBeenCalled()
    expect(manager.flush()).toBeNull()
  })

  it('deletes a draft and clears a pending save', () => {
    vi.useFakeTimers()
    const { storage, values } = createMemoryStorage()
    values.set(draftStorageKey('note-1'), 'existing draft')
    const manager = new DraftManager({
      storage: createDraftWebStorageAdapter(storage),
      sessionKey: 'note-1',
      delay: 500,
      now: () => new Date('2026-07-29T13:00:00.000Z'),
      getSnapshot: () => createSnapshot('Changed'),
    })

    manager.scheduleSave()

    expect(manager.deleteDraft()).toEqual({ success: true })
    expect(values.has(draftStorageKey('note-1'))).toBe(false)

    vi.advanceTimersByTime(500)
    expect(values.has(draftStorageKey('note-1'))).toBe(false)
  })
})
