import { expect, test } from '@playwright/test'

import {
  addTodo,
  confirmDialog,
  createSavedNote,
  dialogByTitle,
  fillTitle,
  openHome,
  openNewNote,
  openNoteByTitle,
  saveNote,
  titleField,
} from './helpers/notes'
import { clearAppStorage } from './helpers/storage'

// Редактор: создание, валидация, CRUD Todo, отмена/удаление, not-found, persistence
test.describe('note editor', () => {
  test.beforeEach(async ({ page }) => {
    await clearAppStorage(page)
  })

  test('opens create page by direct URL', async ({ page }) => {
    await openNewNote(page)
    await expect(page).toHaveURL('/notes/new')
    await expect(titleField(page)).toBeVisible()
    // Пустая новая заметка совпадает с baseline — статус «Сохранено», пока нет правок
    await expect(page.getByText('Сохранено')).toBeVisible()
  })

  test('blocks save without a title and shows a field error', async ({ page }) => {
    await openNewNote(page)
    await addTodo(page, 'Без названия')
    await page.getByRole('button', { name: 'Сохранить', exact: true }).click()

    await expect(page).toHaveURL('/notes/new')
    await expect(page.getByText('Введите название заметки.')).toBeVisible()
    await expect(titleField(page)).toHaveAttribute('aria-invalid', 'true')
  })

  test('creates, edits, toggles and removes todos then saves', async ({ page }) => {
    await openNewNote(page)
    await fillTitle(page, 'Рабочие задачи')
    await addTodo(page, 'Написать план')
    await addTodo(page, 'Собрать отзывы')

    await page.getByLabel('Задача 1').fill('Написать план v2')
    await page.getByLabel('Задача 1').blur()
    // Чекбокс визуально перекрыт span — force click по input
    await page.getByLabel('Отметить задачу 1 как выполненную').check({ force: true })
    await page.getByRole('button', { name: 'Удалить задачу 2' }).click()

    await expect(page.getByText('Не сохранено')).toBeVisible()
    await saveNote(page)

    await expect(page.getByRole('link', { name: 'Рабочие задачи' })).toBeVisible()
    await expect(page.getByText('Написать план v2', { exact: true })).toBeVisible()
    await expect(page.getByText('Собрать отзывы', { exact: true })).toBeHidden()
  })

  // Без несохранённых изменений отмена сразу уходит на главную
  test('cancels without confirmation when there are no changes', async ({ page }) => {
    await createSavedNote(page, 'Чистая', ['Одна'])
    await openNoteByTitle(page, 'Чистая')

    await expect(page.getByText('Сохранено')).toBeVisible()
    await page.getByRole('button', { name: 'Отмена' }).click()

    await expect(dialogByTitle(page, 'Сохранить изменения?')).toBeHidden()
    await expect(page).toHaveURL('/')
  })

  // С dirty-состоянием отмена требует подтверждения; «Не сохранять» откатывает правки
  test('asks for confirmation when cancelling dirty edits', async ({ page }) => {
    await createSavedNote(page, 'Грязная', ['Одна'])
    await openNoteByTitle(page, 'Грязная')

    await fillTitle(page, 'Грязная изменённая')
    await page.getByRole('button', { name: 'Отмена' }).click()

    await expect(dialogByTitle(page, 'Сохранить изменения?')).toBeVisible()
    await confirmDialog(page, 'Сохранить изменения?', 'Не сохранять')
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('link', { name: 'Грязная' })).toBeVisible()
  })

  test('deletes an existing note from the editor', async ({ page }) => {
    await createSavedNote(page, 'Удалить меня', ['Todo'])
    await openNoteByTitle(page, 'Удалить меня')

    await page.getByRole('button', { name: 'Удалить заметку' }).click()
    await confirmDialog(page, 'Удалить заметку?', 'Удалить')

    await expect(page).toHaveURL('/')
    await expect(page.getByRole('heading', { name: 'Заметок пока нет' })).toBeVisible()
  })

  test('shows not-found state for a missing note id', async ({ page }) => {
    await openHome(page)
    await page.goto('/notes/missing-note-id')

    await expect(page.getByRole('heading', { name: 'Заметка не найдена' })).toBeVisible()
    await page.getByRole('link', { name: 'Вернуться к заметкам' }).click()
    await expect(page).toHaveURL('/')
  })

  test('keeps saved notes after reload', async ({ page }) => {
    await createSavedNote(page, 'После перезагрузки', ['Пункт'])
    await page.reload()

    await expect(page.getByRole('link', { name: 'После перезагрузки' })).toBeVisible()
    await expect(page.getByText('Пункт', { exact: true })).toBeVisible()
  })
})
