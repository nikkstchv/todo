import { expect, type Locator, type Page } from '@playwright/test'

import { clearAppStorage } from './storage'

// Чуть больше debounce черновика в приложении (500 ms), чтобы запись успела попасть в storage
const DRAFT_DEBOUNCE_MS = 600

/** Главная страница с чистым storage. */
export async function openHome(page: Page): Promise<void> {
  await clearAppStorage(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Заметки', level: 1 })).toBeVisible()
}

/** Прямой переход на создание заметки. */
export async function openNewNote(page: Page): Promise<void> {
  await page.goto('/notes/new')
  await expect(page.getByRole('heading', { name: 'Новая заметка', level: 1 })).toBeVisible()
}

export function titleField(page: Page): Locator {
  return page.getByLabel('Название заметки')
}

export function newTodoField(page: Page): Locator {
  return page.getByLabel('Новая задача')
}

export function dialogByTitle(page: Page, title: string): Locator {
  return page.getByRole('dialog', { name: title })
}

/** Меняет название и снимает фокус — фиксирует группу истории на blur. */
export async function fillTitle(page: Page, title: string): Promise<void> {
  await titleField(page).fill(title)
  await titleField(page).blur()
}

export async function addTodo(page: Page, text: string): Promise<void> {
  await newTodoField(page).fill(text)
  await page.getByRole('button', { name: 'Добавить задачу' }).click()
}

/**
 * Сохраняет заметку.
 * exact: true — не путать с кнопкой «Сохранить как новую».
 */
export async function saveNote(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(page).toHaveURL('/')
}

/** Создаёт и сохраняет заметку с опциональным списком задач. */
export async function createSavedNote(
  page: Page,
  title: string,
  todos: string[] = [],
): Promise<void> {
  await openNewNote(page)
  await fillTitle(page, title)

  for (const todo of todos) {
    await addTodo(page, todo)
  }

  await saveNote(page)
}

export async function openNoteByTitle(page: Page, title: string): Promise<void> {
  await page.getByRole('link', { name: title }).click()
  await expect(page.getByRole('heading', { name: 'Заметка', level: 1 })).toBeVisible()
}

/** Ждёт debounce записи черновика перед reload. */
export async function waitForDraftDebounce(page: Page): Promise<void> {
  await page.waitForTimeout(DRAFT_DEBOUNCE_MS)
}

/** Подтверждает действие в модалке по заголовку и подписи кнопки. */
export async function confirmDialog(
  page: Page,
  title: string,
  actionLabel: string,
): Promise<void> {
  const dialog = dialogByTitle(page, title)
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: actionLabel }).click()
  await expect(dialog).toBeHidden()
}
