import { expect, test } from '@playwright/test'

import {
  confirmDialog,
  createSavedNote,
  dialogByTitle,
  fillTitle,
  openNoteByTitle,
  saveNote,
  titleField,
} from './helpers/notes'
import {
  clearAppStorage,
  expectDraftTitle,
  expectNoDrafts,
} from './helpers/storage'

/**
 * Синхронизация вкладок через storage:
 * обновление списка и сценарий внешнего удаления открытой заметки.
 * Две page в одном context делят localStorage и получают событие storage.
 */
test.describe('multi-tab sync', () => {
  test.beforeEach(async ({ page }) => {
    await clearAppStorage(page)
  })

  // Обычный sync: create во вкладке B отражается на главной вкладки A без reload
  test('updates the home list when another tab creates a note', async ({ context, page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Заметок пока нет' })).toBeVisible()

    const otherTab = await context.newPage()
    await createSavedNote(otherTab, 'Из другой вкладки', ['Пункт'])

    await expect(page.getByRole('link', { name: 'Из другой вкладки' })).toBeVisible()
    await expect(page.getByText('Пункт', { exact: true })).toBeVisible()
  })

  test('updates the home list when another tab renames a note', async ({ context, page }) => {
    await createSavedNote(page, 'Старое имя', ['Todo'])
    await expect(page.getByRole('link', { name: 'Старое имя' })).toBeVisible()

    const otherTab = await context.newPage()
    await otherTab.goto('/')
    await openNoteByTitle(otherTab, 'Старое имя')
    await fillTitle(otherTab, 'Новое имя')
    await saveNote(otherTab)

    await expect(page.getByRole('link', { name: 'Новое имя' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Старое имя' })).toBeHidden()
  })

  test('updates the home list when another tab deletes a note', async ({ context, page }) => {
    await createSavedNote(page, 'К удалению', ['Todo'])
    await expect(page.getByRole('link', { name: 'К удалению' })).toBeVisible()

    const otherTab = await context.newPage()
    await otherTab.goto('/')
    await otherTab.getByRole('button', { name: 'Удалить заметку «К удалению»' }).click()
    await confirmDialog(otherTab, 'Удалить заметку?', 'Удалить')

    await expect(page.getByRole('heading', { name: 'Заметок пока нет' })).toBeVisible()
  })

  // При внешнем удалении редактор не падает и сразу пишет локальный черновик
  test('keeps a local draft when the open note is deleted elsewhere', async ({ context, page }) => {
    await createSavedNote(page, 'Черновик sync', ['База'])
    await openNoteByTitle(page, 'Черновик sync')
    await fillTitle(page, 'Локальная копия')

    const otherTab = await context.newPage()
    await otherTab.goto('/')
    await otherTab.getByRole('button', { name: 'Удалить заметку «Черновик sync»' }).click()
    await confirmDialog(otherTab, 'Удалить заметку?', 'Удалить')

    await expect(page.getByRole('alert')).toContainText('Заметка удалена в другой вкладке')
    await expect(titleField(page)).toHaveValue('Локальная копия')
    await expectDraftTitle(page, 'Локальная копия')
  })

  test('handles note deleted in another tab and saves as new', async ({ context, page }) => {
    await createSavedNote(page, 'Общая', ['Пункт'])
    await openNoteByTitle(page, 'Общая')
    await fillTitle(page, 'Общая локальная копия')

    const otherTab = await context.newPage()
    await otherTab.goto('/')
    await expect(otherTab.getByRole('link', { name: 'Общая' })).toBeVisible()
    await otherTab.getByRole('button', { name: 'Удалить заметку «Общая»' }).click()
    await confirmDialog(otherTab, 'Удалить заметку?', 'Удалить')
    await expect(otherTab.getByRole('heading', { name: 'Заметок пока нет' })).toBeVisible()

    // Обычное сохранение поверх удалённой заметки блокируется
    await expect(page.getByRole('alert')).toContainText('Заметка удалена в другой вкладке')
    await expect(page.getByRole('button', { name: 'Сохранить', exact: true })).toBeDisabled()
    await expectDraftTitle(page, 'Общая локальная копия')

    await page.getByRole('button', { name: 'Сохранить как новую' }).click()
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('link', { name: 'Общая локальная копия' })).toBeVisible()
    await expect(page.getByRole('alert')).toBeHidden()
    await expectNoDrafts(page)

    // Регресс: после «Сохранить как новую» watcher не должен снова включать режим внешнего удаления
    await openNoteByTitle(page, 'Общая локальная копия')
    await expect(page.getByRole('alert')).toBeHidden()
    await expect(page.getByRole('button', { name: 'Сохранить', exact: true })).toBeEnabled()
  })

  test('returns home after external deletion without saving', async ({ context, page }) => {
    await createSavedNote(page, 'Уйдёт', ['X'])
    await openNoteByTitle(page, 'Уйдёт')
    await fillTitle(page, 'Локальные правки')

    const otherTab = await context.newPage()
    await otherTab.goto('/')
    await otherTab.getByRole('button', { name: 'Удалить заметку «Уйдёт»' }).click()
    await confirmDialog(otherTab, 'Удалить заметку?', 'Удалить')

    await expect(page.getByRole('alert')).toContainText('Заметка удалена в другой вкладке')
    await expectDraftTitle(page, 'Локальные правки')
    await page.getByRole('button', { name: 'Вернуться на главную' }).click()
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('heading', { name: 'Заметок пока нет' })).toBeVisible()
    // Отказ от рабочей копии удаляет черновик — иначе он всплывёт при следующем визите
    await expectNoDrafts(page)

    await page.goto('/notes/new')
    await expect(dialogByTitle(page, 'Восстановить черновик?')).toBeHidden()
  })

  // Reload после внешнего удаления: восстановить черновик → снова режим deleted → save as new
  test('restores an externally deleted note draft after reload', async ({ context, page }) => {
    await createSavedNote(page, 'После reload', ['Todo'])
    await openNoteByTitle(page, 'После reload')
    await fillTitle(page, 'Черновик после reload')

    const otherTab = await context.newPage()
    await otherTab.goto('/')
    await otherTab.getByRole('button', { name: 'Удалить заметку «После reload»' }).click()
    await confirmDialog(otherTab, 'Удалить заметку?', 'Удалить')

    await expect(page.getByRole('alert')).toContainText('Заметка удалена в другой вкладке')
    await expectDraftTitle(page, 'Черновик после reload')

    await page.reload()

    await expect(dialogByTitle(page, 'Восстановить черновик?')).toBeVisible()
    await confirmDialog(page, 'Восстановить черновик?', 'Восстановить')

    await expect(titleField(page)).toHaveValue('Черновик после reload')
    await expect(page.getByRole('alert')).toContainText('Заметка удалена в другой вкладке')
    await expect(page.getByRole('button', { name: 'Сохранить', exact: true })).toBeDisabled()

    await page.getByRole('button', { name: 'Сохранить как новую' }).click()
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('link', { name: 'Черновик после reload' })).toBeVisible()
    await expectNoDrafts(page)
  })
})
