import { computed, onBeforeUnmount, ref, watch } from 'vue'

import type { EditorDraftV1 } from '~/types/draft'
import type { HistoryOperation } from '~/types/history'
import type { Note } from '~/types/note'
import type { PersistenceError } from '~/types/storage'
import { DraftManager } from '~/utils/drafts/manager'
import {
  CREATE_DRAFT_SESSION_KEY,
  findMatchingDraft,
  isDraftOlderThanNote,
  loadDraft,
  restoreDraftNote,
} from '~/utils/drafts/persistence'
import { createDraftWebStorageAdapter } from '~/utils/drafts/web-storage'
import { HistoryEngine } from '~/utils/history/engine'
import { TextInputHistoryGrouper } from '~/utils/history/text-input-group'
import {
  copyNoteAsNew,
  isNoteExternallyDeleted,
} from '~/utils/notes/external-sync'
import { createEmptyNote, createTodo, validateNote } from '~/utils/notes/note'

const TEXT_HISTORY_DELAY = 500

type EditorMode = 'create' | 'edit'
type EditorStatus = 'ready' | 'not-found'
type SaveStatus = 'idle' | 'saving' | 'failed'

function cloneNote(note: Note): Note {
  return {
    ...note,
    todos: note.todos.map(todo => ({ ...todo })),
  }
}

function hasSameEditableContent(left: Note, right: Note): boolean {
  if (left.title !== right.title || left.todos.length !== right.todos.length) {
    return false
  }

  return left.todos.every((todo, index) => {
    const other = right.todos[index]

    return other !== undefined
      && todo.id === other.id
      && todo.text === other.text
      && todo.completed === other.completed
  })
}

function generateId(): string {
  return globalThis.crypto.randomUUID()
}

// Механизм: оркестрация сессии редактора.
// - Working copy заметки + HistoryEngine + TextInputHistoryGrouper + DraftManager.
// - Save пишет в notes store; dirty/external-delete держат черновик.
// - Watcher store детектит внешнее удаление и блокирует обычное сохранение.

export function useNoteEditor(routeId: string) {
  const notesStore = useNotesStore()
  if (!notesStore.initialized) {
    notesStore.initialize()
  }

  const mode: EditorMode = routeId === 'new' ? 'create' : 'edit'
  const storedNote = mode === 'edit' ? notesStore.getById(routeId) : null
  const initialNote = mode === 'create'
    ? createEmptyNote({ generateId, now: () => new Date() })
    : storedNote
  const status = ref<EditorStatus>(initialNote === null ? 'not-found' : 'ready')
  const editorNote = initialNote
    ?? createEmptyNote({ generateId, now: () => new Date() })
  const note = ref<Note>(cloneNote(editorNote))
  const baseline = ref<Note>(cloneNote(note.value))
  const history = new HistoryEngine()
  const canUndo = ref(false)
  const canRedo = ref(false)
  const validationAttempted = ref(false)
  const newTodoText = ref('')
  const newTodoError = ref<string>()
  const saveStatus = ref<SaveStatus>('idle')
  const saveError = ref<string>()
  const draftStorage = createDraftWebStorageAdapter(globalThis.localStorage)
  const draftQuery = mode === 'edit'
    ? { mode: 'edit' as const, noteId: routeId }
    : { mode: 'create' as const, sessionKey: CREATE_DRAFT_SESSION_KEY }
  const draftSessionKey = mode === 'edit' ? routeId : CREATE_DRAFT_SESSION_KEY
  const loadedDraft = loadDraft(draftStorage, draftQuery)
  // Черновик ищем и при not-found: заметка могла быть удалена в другой вкладке,
  // а локальный черновик всё ещё доступен для «Сохранить как новую».
  const matchingDraft = findMatchingDraft(loadedDraft.draft, draftQuery)
  const draftToRestore = ref<EditorDraftV1 | null>(matchingDraft)
  const draftError = ref<PersistenceError | null>(loadedDraft.error)
  const externallyDeleted = ref(false)
  let disposed = false
  // Ключ активного текстового поля: группа истории стартует при focus/первом вводе
  let activeTextKey: string | null = null

  const draftManager = new DraftManager({
    storage: draftStorage,
    sessionKey: draftSessionKey,
    // null-снимок означает «черновик не нужен» — менеджер удалит его из storage
    getSnapshot: () => isDirty.value || externallyDeleted.value
      ? {
          key: draftSessionKey,
          sourceNoteId: mode === 'edit' ? routeId : null,
          note: cloneNote(note.value),
        }
      : null,
    now: () => new Date(),
  })

  watch(
    () => notesStore.notes,
    (savedNotes) => {
      if (
        mode !== 'edit'
        || status.value !== 'ready'
        || externallyDeleted.value
        // После «Сохранить как новую» рабочая копия получает новый ID:
        // отсутствие исходного routeId в store больше не считается внешним удалением.
        || note.value.id !== routeId
        || !isNoteExternallyDeleted(routeId, savedNotes)
      ) {
        return
      }

      externallyDeleted.value = true
      saveStatus.value = 'failed'
      saveError.value = 'Эта заметка удалена в другой вкладке. Обычное сохранение недоступно.'
      draftManager.scheduleSave()
      const draftResult = draftManager.flush()
      if (draftResult && !draftResult.success) {
        draftError.value = draftResult.error
      }
    },
  )

  // Текст уже применён к note в UI; execute идемпотентно фиксирует операцию в стеке
  function recordAlreadyAppliedOperation(operation: HistoryOperation): void {
    note.value = history.execute(note.value, operation)
    updateHistoryAvailability()
  }

  const textHistory = new TextInputHistoryGrouper({
    delay: TEXT_HISTORY_DELAY,
    onCommit: recordAlreadyAppliedOperation,
  })

  const isDirty = computed(() => !hasSameEditableContent(
    note.value,
    baseline.value,
  ))
  const draftIsOlderThanSaved = computed(() => (
    draftToRestore.value !== null
    && storedNote !== null
    && isDraftOlderThanNote(draftToRestore.value, storedNote)
  ))
  const titleError = computed(() => (
    validationAttempted.value && note.value.title.trim().length === 0
      ? 'Введите название заметки.'
      : undefined
  ))
  const todoErrors = computed<Record<string, string>>(() => {
    const errors: Record<string, string> = {}

    for (const todo of note.value.todos) {
      if (todo.text.trim().length === 0) {
        errors[todo.id] = 'Введите текст задачи.'
      }
    }

    return errors
  })

  function scheduleDraftSave(): void {
    draftManager.scheduleSave()
  }

  function updateHistoryAvailability(): void {
    canUndo.value = history.canUndo
    canRedo.value = history.canRedo
  }

  function focusTitle(): void {
    activeTextKey = 'title'
    textHistory.focus({ type: 'title' }, note.value.title)
  }

  function setTitle(value: string): void {
    // Lazy-start группы, если ввод пришёл без предшествующего focus-события
    if (activeTextKey !== 'title') {
      focusTitle()
    }

    note.value = {
      ...note.value,
      title: value,
    }
    textHistory.input(value)
    scheduleDraftSave()
  }

  function blurTextField(): void {
    textHistory.blur()
    activeTextKey = null
  }

  function focusTodo(todoId: string): void {
    const todo = note.value.todos.find(candidate => candidate.id === todoId)
    if (todo) {
      activeTextKey = `todo:${todoId}`
      textHistory.focus({ type: 'todo', todoId }, todo.text)
    }
  }

  function setTodoText(todoId: string, value: string): void {
    // Lazy-start группы, если ввод пришёл без предшествующего focus-события
    if (activeTextKey !== `todo:${todoId}`) {
      focusTodo(todoId)
    }

    note.value = {
      ...note.value,
      todos: note.value.todos.map(todo => (
        todo.id === todoId ? { ...todo, text: value } : { ...todo }
      )),
    }
    textHistory.input(value)
    scheduleDraftSave()
  }

  function setNewTodoText(value: string): void {
    newTodoText.value = value
    if (value.trim().length > 0) {
      newTodoError.value = undefined
    }
  }

  function addTodo(): void {
    const result = createTodo({ text: newTodoText.value }, { generateId })
    if (!result.success) {
      newTodoError.value = 'Введите текст задачи.'
      return
    }

    // Зафиксировать незакоммиченный ввод до structural-операции, чтобы не смешать их
    textHistory.flush()
    note.value = history.execute(note.value, {
      type: 'add-todo',
      todo: result.todo,
      index: note.value.todos.length,
    })
    updateHistoryAvailability()
    newTodoText.value = ''
    newTodoError.value = undefined
    scheduleDraftSave()
  }

  function toggleTodo(todoId: string): void {
    const todo = note.value.todos.find(candidate => candidate.id === todoId)
    if (!todo) {
      return
    }

    textHistory.flush()
    note.value = history.execute(note.value, {
      type: 'toggle-todo',
      todoId,
      previousCompleted: todo.completed,
      nextCompleted: !todo.completed,
    })
    updateHistoryAvailability()
    scheduleDraftSave()
  }

  function removeTodo(todoId: string): void {
    const index = note.value.todos.findIndex(todo => todo.id === todoId)
    const todo = note.value.todos[index]
    if (todo === undefined) {
      return
    }

    textHistory.flush()
    note.value = history.execute(note.value, {
      type: 'remove-todo',
      todo,
      index,
    })
    updateHistoryAvailability()
    scheduleDraftSave()
  }

  function undo(): void {
    // До undo фиксируем pending-ввод, иначе он потеряется или смешается со стеком
    textHistory.flush()
    if (!history.canUndo) {
      return
    }

    note.value = history.undo(note.value)
    updateHistoryAvailability()
    scheduleDraftSave()
  }

  function redo(): void {
    textHistory.flush()
    if (!history.canRedo) {
      return
    }

    note.value = history.redo(note.value)
    updateHistoryAvailability()
    scheduleDraftSave()
  }

  function save(): boolean {
    // Перед валидацией/сохранением зафиксировать debounce-группу ввода
    textHistory.flush()
    if (externallyDeleted.value) {
      saveStatus.value = 'failed'
      saveError.value = 'Эта заметка удалена в другой вкладке. Обычное сохранение недоступно.'
      return false
    }

    validationAttempted.value = true
    saveError.value = undefined
    const validation = validateNote(note.value)

    if (!validation.valid) {
      return false
    }

    note.value = cloneNote(validation.value)
    saveStatus.value = 'saving'
    const result = mode === 'create'
      ? notesStore.create(note.value)
      : notesStore.update(note.value)

    if (!result.success) {
      saveStatus.value = 'failed'
      externallyDeleted.value = result.error.code === 'NOTE_NOT_FOUND'
      saveError.value = externallyDeleted.value
        ? 'Эта заметка была удалена. Сохранить изменения поверх неё нельзя.'
        : 'Не удалось сохранить заметку.'
      return false
    }

    const savedNote = notesStore.getById(note.value.id)
    if (savedNote) {
      note.value = cloneNote(savedNote)
      baseline.value = cloneNote(savedNote)
    }
    history.clear()
    updateHistoryAvailability()
    validationAttempted.value = false
    saveStatus.value = 'idle'
    draftError.value = draftManager.deleteDraft().success
      ? null
      : { code: 'STORAGE_WRITE_FAILED' }

    return true
  }

  function saveAsNew(): boolean {
    if (mode !== 'edit' || !externallyDeleted.value) {
      return false
    }

    textHistory.flush()
    validationAttempted.value = true
    saveError.value = undefined
    const validation = validateNote(note.value)

    if (!validation.valid) {
      return false
    }

    const copiedNote = copyNoteAsNew(validation.value, {
      generateId,
      now: () => new Date(),
    })
    saveStatus.value = 'saving'
    const result = notesStore.create(copiedNote)

    if (!result.success) {
      saveStatus.value = 'failed'
      saveError.value = 'Не удалось сохранить заметку как новую.'
      return false
    }

    const savedNote = notesStore.getById(copiedNote.id)
    if (savedNote) {
      note.value = cloneNote(savedNote)
      baseline.value = cloneNote(savedNote)
    }
    history.clear()
    updateHistoryAvailability()
    validationAttempted.value = false
    saveStatus.value = 'idle'
    externallyDeleted.value = false
    draftError.value = draftManager.deleteDraft().success
      ? null
      : { code: 'STORAGE_WRITE_FAILED' }

    return true
  }

  function deleteNote(): boolean {
    if (mode !== 'edit') {
      return false
    }

    const result = notesStore.remove(note.value.id)
    if (!result.success) {
      saveError.value = 'Не удалось удалить заметку.'
      return false
    }

    draftError.value = draftManager.deleteDraft().success
      ? null
      : { code: 'STORAGE_WRITE_FAILED' }
    history.clear()
    updateHistoryAvailability()

    return true
  }

  function discardChanges(): void {
    textHistory.clear()
    history.clear()
    updateHistoryAvailability()
    draftError.value = draftManager.deleteDraft().success
      ? null
      : { code: 'STORAGE_WRITE_FAILED' }
  }

  function restorePendingDraft(): void {
    if (draftToRestore.value === null) {
      return
    }

    textHistory.clear()
    history.clear()
    updateHistoryAvailability()
    note.value = restoreDraftNote(draftToRestore.value)
    validationAttempted.value = false
    newTodoText.value = ''
    newTodoError.value = undefined

    // Заметка уже отсутствует в store — обычное сохранение недоступно,
    // но рабочая копия должна открыться для «Сохранить как новую».
    if (status.value === 'not-found') {
      status.value = 'ready'
      externallyDeleted.value = true
      saveStatus.value = 'failed'
      saveError.value = 'Эта заметка удалена в другой вкладке. Обычное сохранение недоступно.'
      draftManager.scheduleSave()
      const draftResult = draftManager.flush()
      if (draftResult && !draftResult.success) {
        draftError.value = draftResult.error
      }
    }
    else {
      saveError.value = undefined
    }

    draftToRestore.value = null
  }

  function rejectPendingDraft(): void {
    if (draftToRestore.value === null) {
      return
    }

    draftError.value = draftManager.deleteDraft().success
      ? null
      : { code: 'STORAGE_WRITE_FAILED' }
    draftToRestore.value = null
  }

  // Принудительно фиксируем отложенный черновик до выгрузки страницы:
  // debounce 500 ms иначе может не успеть при мгновенном reload/закрытии вкладки.
  function persistPendingDraft(): void {
    if (disposed) {
      return
    }

    textHistory.flush()
    const draftResult = draftManager.flush()
    if (draftResult && !draftResult.success) {
      draftError.value = draftResult.error
    }
  }

  function dispose(): void {
    if (disposed) {
      return
    }

    if (import.meta.client) {
      window.removeEventListener('pagehide', persistPendingDraft)
    }

    persistPendingDraft()
    textHistory.clear()
    draftManager.dispose()
    disposed = true
  }

  if (import.meta.client) {
    window.addEventListener('pagehide', persistPendingDraft)
  }

  onBeforeUnmount(dispose)

  return {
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
    focusTitle,
    setTitle,
    blurTextField,
    focusTodo,
    setTodoText,
    setNewTodoText,
    addTodo,
    toggleTodo,
    removeTodo,
    undo,
    redo,
    save,
    saveAsNew,
    deleteNote,
    discardChanges,
    restorePendingDraft,
    rejectPendingDraft,
  }
}
