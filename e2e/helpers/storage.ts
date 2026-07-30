import { expect, type Page } from '@playwright/test'

export const NOTES_STORAGE_KEY = 'todo-notes:state'
export const LEGACY_DRAFT_STORAGE_KEY = 'todo-notes:draft'
export const DRAFT_STORAGE_KEY_PREFIX = 'todo-notes:draft:'
const CLEAR_FLAG_KEY = 'e2e:storage-cleared'

export function draftStorageKey(sessionKey: string): string {
  return `${DRAFT_STORAGE_KEY_PREFIX}${sessionKey}`
}

function isDraftStorageKey(key: string): boolean {
  return key === LEGACY_DRAFT_STORAGE_KEY || key.startsWith(DRAFT_STORAGE_KEY_PREFIX)
}

/**
 * Очищает notes/draft один раз на browser context (при первой загрузке документа),
 * чтобы последующие reload в том же тесте не стирали уже записанный черновик.
 */
export async function clearAppStorage(page: Page): Promise<void> {
  await page.addInitScript(
    ({ notesKey, legacyDraftKey, draftPrefix, flagKey }) => {
      // Флаг в sessionStorage переживает reload, но не другие контексты Playwright
      if (window.sessionStorage.getItem(flagKey) === '1') {
        return
      }

      window.localStorage.removeItem(notesKey)
      for (const key of Object.keys(window.localStorage)) {
        if (
          key === legacyDraftKey
          || key.startsWith(draftPrefix)
        ) {
          window.localStorage.removeItem(key)
        }
      }
      window.sessionStorage.setItem(flagKey, '1')
    },
    {
      notesKey: NOTES_STORAGE_KEY,
      legacyDraftKey: LEGACY_DRAFT_STORAGE_KEY,
      draftPrefix: DRAFT_STORAGE_KEY_PREFIX,
      flagKey: CLEAR_FLAG_KEY,
    },
  )
}

/** Немедленная очистка ключей приложения в уже открытой вкладке. */
export async function clearAppStorageNow(page: Page): Promise<void> {
  await page.evaluate(({ notesKey, legacyDraftKey, draftPrefix }) => {
    window.localStorage.removeItem(notesKey)
    for (const key of Object.keys(window.localStorage)) {
      if (key === legacyDraftKey || key.startsWith(draftPrefix)) {
        window.localStorage.removeItem(key)
      }
    }
  }, {
    notesKey: NOTES_STORAGE_KEY,
    legacyDraftKey: LEGACY_DRAFT_STORAGE_KEY,
    draftPrefix: DRAFT_STORAGE_KEY_PREFIX,
  })
}

/** Сырое значение черновика конкретной сессии или null. */
export async function readDraftJson(
  page: Page,
  sessionKey: string,
): Promise<string | null> {
  return page.evaluate(
    key => window.localStorage.getItem(key),
    draftStorageKey(sessionKey),
  )
}

/** Все сырые значения черновиков (включая legacy). */
export async function readAllDraftJson(page: Page): Promise<string[]> {
  return page.evaluate(({ legacyDraftKey, draftPrefix }) => {
    const drafts: string[] = []
    for (const key of Object.keys(window.localStorage)) {
      if (key === legacyDraftKey || key.startsWith(draftPrefix)) {
        const value = window.localStorage.getItem(key)
        if (value !== null) {
          drafts.push(value)
        }
      }
    }
    return drafts
  }, {
    legacyDraftKey: LEGACY_DRAFT_STORAGE_KEY,
    draftPrefix: DRAFT_STORAGE_KEY_PREFIX,
  })
}

export async function expectNoDrafts(page: Page): Promise<void> {
  await expect.poll(async () => (await readAllDraftJson(page)).length).toBe(0)
}

/**
 * Ждёт появления черновика с ожидаемым названием заметки
 * (нужно после внешнего удаления, где flush может быть чуть отложен).
 */
export async function expectDraftTitle(
  page: Page,
  title: string,
  sessionKey?: string,
): Promise<void> {
  await expect.poll(async () => {
    const rawValues = sessionKey === undefined
      ? await readAllDraftJson(page)
      : [await readDraftJson(page, sessionKey)].filter(
          (value): value is string => value !== null,
        )

    for (const raw of rawValues) {
      try {
        const parsed = JSON.parse(raw) as { note?: { title?: string } }
        if (parsed.note?.title === title) {
          return title
        }
      }
      catch {
        // пропускаем битые значения и ищем дальше
      }
    }

    return null
  }).toBe(title)
}

export { isDraftStorageKey }