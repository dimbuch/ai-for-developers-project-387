import { test, expect } from '@playwright/test'

const BACKEND_URL = 'http://localhost:3000'

/**
 * Завтрашняя дата в формате YYYY-MM-DD.
 * Считается так же, как в календаре страницы записи (toISOString + split),
 * поэтому testid дня календаря совпадает с вычислением в тесте.
 */
function tomorrowDate(): string {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  return date.toISOString().split('T')[0]
}

/** Экранирует спецсимволы для использования в RegExp */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

test.describe('Сквозной сценарий бронирования', () => {
  test('гость создаёт бронирование, владелец отменяет его, гость отменяет по токену', async ({
    page,
    request,
  }) => {
    // Уникальные имена прогона: сервер может содержать данные прошлых запусков
    const stamp = Date.now()
    const eventTypeName = `E2E Знакомство ${stamp}`
    const guestName = `E2E Гость ${stamp}`
    const topic = `E2E Тема разговора ${stamp}`

    // Шаг 0: сид через реальный API backend (без подмены ответов)
    const seedResponse = await request.post(`${BACKEND_URL}/api/event-types`, {
      data: { name: eventTypeName, durationMinutes: 30 },
    })
    expect(seedResponse.ok()).toBeTruthy()

    // Шаг 1: гость создаёт бронирование на странице /booking
    await page.goto('/booking')
    await page
      .getByRole('button', { name: new RegExp(escapeRegExp(eventTypeName)) })
      .click()

    // Выбираем завтрашний день календаря
    await page.getByTestId(`calendar-day-${tomorrowDate()}`).click()

    // Первый свободный слот
    await page.getByTestId('slot-button').first().click()

    // Имя гостя, Тема разговора и отправка формы
    await page.getByLabel('Ваше имя *').fill(guestName)
    await page.getByLabel('Тема разговора').fill(`  ${topic}  `)
    await page.getByRole('button', { name: 'Записаться' }).click()

    // Экран успеха: бронирование создано, тема указана, показан токен отмены
    await expect(page.getByText('Вы записаны!')).toBeVisible()
    await expect(page.getByTestId('booking-success-topic')).toContainText(topic)
    const firstToken = (await page.getByTestId('cancel-token').textContent())?.trim()
    expect(firstToken).toBeTruthy()
    expect(firstToken?.length).toBeGreaterThan(20)

    // Шаг 2: владелец видит бронирование с темой в списке /admin и отменяет его
    await page.goto('/admin')
    const bookingItem = page
      .getByTestId('owner-booking-item')
      .filter({ hasText: guestName })
    await expect(bookingItem).toBeVisible()
    await expect(bookingItem).toContainText(topic)

    await bookingItem.getByRole('button', { name: 'Отменить' }).click()
    // После отмены список перезагружен: бронирование исчезло
    await expect(bookingItem).toHaveCount(0)

    // Шаг 3: гость создаёт второе бронирование без темы (на другом слоте)
    await page.goto('/booking')
    await page
      .getByRole('button', { name: new RegExp(escapeRegExp(eventTypeName)) })
      .click()
    await page.getByTestId(`calendar-day-${tomorrowDate()}`).click()
    await page.getByTestId('slot-button').nth(1).click()
    await page.getByLabel('Ваше имя *').fill(guestName)
    await page.getByRole('button', { name: 'Записаться' }).click()
    await expect(page.getByText('Вы записаны!')).toBeVisible()
    // Без темы блок темы на экране успеха не отображается
    await expect(page.getByTestId('booking-success-topic')).toHaveCount(0)
    const secondToken = (await page.getByTestId('cancel-token').textContent())?.trim()
    expect(secondToken).toBeTruthy()

    // Шаг 4: гость отменяет бронирование по токену отмены
    await page.getByPlaceholder('Токен отмены').fill(secondToken ?? '')
    await page.getByRole('button', { name: 'Отменить запись' }).click()
    await expect(page.getByText('Бронирование отменено')).toBeVisible()
  })
})
