import { expect, test } from '@playwright/test'

import {
  confirmDialog,
  createSavedNote,
  dialogByTitle,
  fillTitle,
  openNewNote,
  openNoteByTitle,
  titleField,
  waitForDraftDebounce,
} from './helpers/notes'
import { clearAppStorage, expectDraftTitle } from './helpers/storage'

// Черновики: предложение восстановить после reload; отклонение возвращает к сохранённой версии
test.describe('draft recovery', () => {
  test.beforeEach(async ({ page }) => {
    await clearAppStorage(page)
  })

  test('offers to restore a create draft after reload', async ({ page }) => {
    await openNewNote(page)
    await fillTitle(page, 'Черновик создания')
    // Без ожидания debounce последняя правка может не попасть в localStorage
    await waitForDraftDebounce(page)
    await page.reload()

    await expect(dialogByTitle(page, 'Восстановить черновик?')).toBeVisible()
    await confirmDialog(page, 'Восстановить черновик?', 'Восстановить')
    await expect(titleField(page)).toHaveValue('Черновик создания')
  })

  test('rejects a draft and starts from the saved note', async ({ page }) => {
    await createSavedNote(page, 'Сохранённая', ['База'])
    await openNoteByTitle(page, 'Сохранённая')

    await fillTitle(page, 'Несохранённая правка')
    await waitForDraftDebounce(page)
    await page.reload()

    await expect(dialogByTitle(page, 'Восстановить черновик?')).toBeVisible()
    await confirmDialog(page, 'Восстановить черновик?', 'Удалить черновик')
    await expect(titleField(page)).toHaveValue('Сохранённая')
    await expect(dialogByTitle(page, 'Восстановить черновик?')).toBeHidden()
  })

  // Параллельные сессии пишут в разные ключи и не затирают чужие черновики
  test('keeps drafts for different notes isolated', async ({ context, page }) => {
    await createSavedNote(page, 'Первая', ['A'])
    await createSavedNote(page, 'Вторая', ['B'])

    await openNoteByTitle(page, 'Первая')
    await fillTitle(page, 'Черновик первой')
    await waitForDraftDebounce(page)

    const otherTab = await context.newPage()
    await otherTab.goto('/')
    await openNoteByTitle(otherTab, 'Вторая')
    await fillTitle(otherTab, 'Черновик второй')
    await waitForDraftDebounce(otherTab)

    await expectDraftTitle(page, 'Черновик первой')
    await expectDraftTitle(otherTab, 'Черновик второй')

    await page.reload()
    await expect(dialogByTitle(page, 'Восстановить черновик?')).toBeVisible()
    await confirmDialog(page, 'Восстановить черновик?', 'Восстановить')
    await expect(titleField(page)).toHaveValue('Черновик первой')

    await otherTab.reload()
    await expect(dialogByTitle(otherTab, 'Восстановить черновик?')).toBeVisible()
    await confirmDialog(otherTab, 'Восстановить черновик?', 'Восстановить')
    await expect(titleField(otherTab)).toHaveValue('Черновик второй')
  })
})
