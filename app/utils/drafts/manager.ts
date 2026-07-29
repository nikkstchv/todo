// Механизм: debounce-запись черновика редактора.
// - scheduleSave откладывает commit; flush пишет сразу.
// - getSnapshot() === null означает «черновик не нужен» → удаление из storage.
// - sessionKey фиксирует слот хранилища (noteId или create-session).
// - После dispose новые сохранения игнорируются.

import type {
  DraftSnapshot,
  DraftStorageAdapter,
  EditorDraftV1,
} from '../../types/draft'
import type { StorageWriteResult } from '../../types/storage'
import { removeDraft, saveDraft } from './persistence'

export const DEFAULT_DRAFT_SAVE_DELAY = 500

interface DraftManagerOptions {
  storage: DraftStorageAdapter
  sessionKey: string
  getSnapshot: () => DraftSnapshot | null
  now: () => Date
  delay?: number
}

export class DraftManager {
  private readonly storage: DraftStorageAdapter
  private readonly sessionKey: string
  private readonly getSnapshot: () => DraftSnapshot | null
  private readonly now: () => Date
  private readonly delay: number
  private timer: ReturnType<typeof setTimeout> | undefined
  private pending = false
  private disposed = false

  constructor(options: DraftManagerOptions) {
    this.storage = options.storage
    this.sessionKey = options.sessionKey
    this.getSnapshot = options.getSnapshot
    this.now = options.now
    this.delay = Math.max(0, options.delay ?? DEFAULT_DRAFT_SAVE_DELAY)
  }

  scheduleSave(): void {
    if (this.disposed) {
      return
    }

    this.pending = true
    this.clearTimer()
    this.timer = setTimeout(() => {
      this.timer = undefined
      this.commitPending()
    }, this.delay)
  }

  flush(): StorageWriteResult | null {
    if (this.disposed || !this.pending) {
      return null
    }

    this.clearTimer()

    return this.commitPending()
  }

  cancel(): void {
    this.clearTimer()
    this.pending = false
  }

  dispose(): void {
    this.cancel()
    this.disposed = true
  }

  deleteDraft(): StorageWriteResult {
    this.cancel()

    return removeDraft(this.storage, this.sessionKey)
  }

  private commitPending(): StorageWriteResult {
    this.pending = false
    const snapshot = this.getSnapshot()

    // null = dirty сброшен / нечего хранить → удаляем черновик, а не пишем пустой
    if (snapshot === null) {
      return removeDraft(this.storage, this.sessionKey)
    }

    const draft: EditorDraftV1 = {
      ...snapshot,
      key: this.sessionKey,
      version: 1,
      note: {
        ...snapshot.note,
        todos: snapshot.note.todos.map(todo => ({ ...todo })),
      },
      updatedAt: this.now().toISOString(),
    }

    return saveDraft(this.storage, draft)
  }

  private clearTimer(): void {
    if (this.timer === undefined) {
      return
    }

    clearTimeout(this.timer)
    this.timer = undefined
  }
}
