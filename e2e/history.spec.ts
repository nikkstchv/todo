import { expect, test } from '@playwright/test'

import {
  addTodo,
  createSavedNote,
  fillTitle,
  openNoteByTitle,
  titleField,
} from './helpers/notes'
import { clearAppStorage } from './helpers/storage'

// Undo/redo: кнопки тулбара, глобальные хоткеи вне полей, очистка redo
test.describe('undo and redo', () => {
  test.beforeEach(async ({ page }) => {
    await clearAppStorage(page)
  })

  test('undoes and redoes edits with toolbar buttons', async ({ page }) => {
    await createSavedNote(page, 'История', ['Первая'])
    await openNoteByTitle(page, 'История')

    await fillTitle(page, 'История изменена')
    await addTodo(page, 'Вторая')

    await expect(page.getByRole('button', { name: 'Отменить' })).toBeEnabled()
    // Сначала откатываем добавление Todo, затем смену названия
    await page.getByRole('button', { name: 'Отменить' }).click()
    await expect(page.getByLabel('Задача 2')).toBeHidden()

    await page.getByRole('button', { name: 'Отменить' }).click()
    await expect(titleField(page)).toHaveValue('История')

    await page.getByRole('button', { name: 'Повторить' }).click()
    await expect(titleField(page)).toHaveValue('История изменена')

    await page.getByRole('button', { name: 'Повторить' }).click()
    await expect(page.getByLabel('Задача 2')).toHaveValue('Вторая')
  })

  // Вне input/textarea хоткеи управляют историей приложения, а не нативным undo поля
  test('supports keyboard undo and redo outside editable fields', async ({ page }) => {
    await createSavedNote(page, 'Клавиатура', ['A'])
    await openNoteByTitle(page, 'Клавиатура')

    await fillTitle(page, 'Клавиатура 2')
    await titleField(page).blur()
    // Снимаем фокус с поля, иначе Ctrl/Cmd+Z уйдёт в нативную историю браузера
    await page.locator('body').click({ position: { x: 8, y: 8 } })

    // ControlOrMeta: Cmd на macOS, Ctrl на остальных ОС
    await page.keyboard.press('ControlOrMeta+KeyZ')
    await expect(titleField(page)).toHaveValue('Клавиатура')

    await page.keyboard.press('ControlOrMeta+Shift+KeyZ')
    await expect(titleField(page)).toHaveValue('Клавиатура 2')
  })

  // Новое изменение после undo полностью очищает redo-стек
  test('clears redo after a new change following undo', async ({ page }) => {
    await createSavedNote(page, 'Ветка', ['A'])
    await openNoteByTitle(page, 'Ветка')

    await fillTitle(page, 'Ветка B')
    await page.getByRole('button', { name: 'Отменить' }).click()
    await expect(page.getByRole('button', { name: 'Повторить' })).toBeEnabled()

    await fillTitle(page, 'Ветка C')
    await expect(page.getByRole('button', { name: 'Повторить' })).toBeDisabled()
    await expect(titleField(page)).toHaveValue('Ветка C')
  })
})
