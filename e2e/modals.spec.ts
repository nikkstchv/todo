import { expect, test } from '@playwright/test'

import {
  createSavedNote,
  dialogByTitle,
  fillTitle,
  openNewNote,
  openNoteByTitle,
  titleField,
  waitForDraftDebounce,
} from './helpers/notes'
import { clearAppStorage } from './helpers/storage'

// Модалки: Escape, фокус внутри dialog; черновик Escape не закрывает
test.describe('modal accessibility', () => {
  test.beforeEach(async ({ page }) => {
    await clearAppStorage(page)
  })

  test('closes delete confirmation with Escape and restores focus path', async ({ page }) => {
    await createSavedNote(page, 'Модалка', ['Todo'])
    await page.getByRole('button', { name: 'Удалить заметку «Модалка»' }).click()

    const dialog = dialogByTitle(page, 'Удалить заметку?')
    await expect(dialog).toBeVisible()
    // При открытии фокус должен оказаться на одном из действий диалога
    await expect(dialog.getByRole('button').first()).toBeFocused()

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('link', { name: 'Модалка' })).toBeVisible()
  })

  test('closes cancel confirmation with Escape', async ({ page }) => {
    await createSavedNote(page, 'Отмена', ['Todo'])
    await openNoteByTitle(page, 'Отмена')
    await fillTitle(page, 'Отмена изменена')
    await page.getByRole('button', { name: 'Отмена' }).click()

    const dialog = dialogByTitle(page, 'Сохранить изменения?')
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    // Закрытие по Escape оставляет пользователя в редакторе
    await expect(page).toHaveURL(/\/notes\//)
  })

  // У диалога черновика closeOnEscape: false — Escape не должен его закрывать
  test('keeps draft recovery dialog open on Escape', async ({ page }) => {
    await openNewNote(page)
    await fillTitle(page, 'Draft modal')
    await waitForDraftDebounce(page)
    await page.reload()

    const dialog = dialogByTitle(page, 'Восстановить черновик?')
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeVisible()
    // Без восстановления рабочая копия остаётся пустой (create session)
    await expect(titleField(page)).toHaveValue('')
  })
})
