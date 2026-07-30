import { expect, test } from '@playwright/test'

import {
  confirmDialog,
  createSavedNote,
  openHome,
} from './helpers/notes'
import { clearAppStorage } from './helpers/storage'

// Главная: пустое состояние, превью карточки, удаление с подтверждением
test.describe('home page', () => {
  test.beforeEach(async ({ page }) => {
    await clearAppStorage(page)
  })

  test('shows empty state and create action', async ({ page }) => {
    await openHome(page)

    await expect(page.getByRole('heading', { name: 'Заметок пока нет' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Создать заметку' }).first()).toBeVisible()
  })

  test('opens create page from header action', async ({ page }) => {
    await openHome(page)
    await page.getByRole('link', { name: 'Создать заметку' }).first().click()
    await expect(page).toHaveURL('/notes/new')
  })

  // На карточке видны только первые 3 Todo и счётчик скрытых
  test('shows first three todos and hidden count on a card', async ({ page }) => {
    await createSavedNote(page, 'Покупки', [
      'Молоко',
      'Хлеб',
      'Яйца',
      'Сыр',
      'Масло',
    ])

    await expect(page.getByRole('link', { name: 'Покупки' })).toBeVisible()
    // exact — не цеплять visually-hidden «Не выполнено: …»
    await expect(page.getByText('Молоко', { exact: true })).toBeVisible()
    await expect(page.getByText('Хлеб', { exact: true })).toBeVisible()
    await expect(page.getByText('Яйца', { exact: true })).toBeVisible()
    await expect(page.getByText('Сыр', { exact: true })).toBeHidden()
    await expect(page.getByText('Масло', { exact: true })).toBeHidden()
    await expect(page.getByText('Ещё 2 задачи')).toBeVisible()
  })

  test('deletes a note from the list after confirmation', async ({ page }) => {
    await createSavedNote(page, 'Временная', ['Одна задача'])

    await page.getByRole('button', { name: 'Удалить заметку «Временная»' }).click()
    await confirmDialog(page, 'Удалить заметку?', 'Удалить')

    await expect(page.getByRole('link', { name: 'Временная' })).toBeHidden()
    await expect(page.getByRole('heading', { name: 'Заметок пока нет' })).toBeVisible()
  })
})
