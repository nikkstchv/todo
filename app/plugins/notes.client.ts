// Механизм: client bootstrap заметок и межвкладочный sync.
// - initialize() store при старте приложения.
// - Слушает storage только для localStorage и прокидывает в applyExternalState.
// - Cleanup только при HMR dispose: pagehide/bfcache не должен снимать listener,
//   иначе tab-sync молча ломается до полного reload.

import { applyNotesStorageEvent } from '~/utils/storage/tab-sync'

export default defineNuxtPlugin(() => {
  const notesStore = useNotesStore()

  notesStore.initialize()

  function handleStorage(event: StorageEvent): void {
    // Реагируем только на localStorage (не sessionStorage / другие area)
    if (event.storageArea !== globalThis.localStorage) {
      return
    }

    applyNotesStorageEvent(event, state => notesStore.applyExternalState(state))
  }

  function cleanup(): void {
    globalThis.removeEventListener('storage', handleStorage)
  }

  globalThis.addEventListener('storage', handleStorage)

  import.meta.hot?.dispose(cleanup)
})
