import { describe, it, expect, beforeEach } from 'vitest'
import { fastify } from '../server.js'
import { addBooking, clearBookings } from '../repositories/bookings.js'
import type { Booking } from '../domain/types.js'

/** Создаёт Тип встречи через API и возвращает его тело */
async function createEventType(name = 'Тестовый тип', durationMinutes = 30) {
  const response = await fastify.inject({
    method: 'POST',
    url: '/api/event-types',
    payload: { name, durationMinutes },
  })
  expect(response.statusCode).toBe(201)
  return JSON.parse(response.body) as { id: string; name: string; durationMinutes: number }
}

/** Дата завтрашнего дня в формате YYYY-MM-DD */
function tomorrowDate(): string {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  return date.toISOString().split('T')[0]
}

/** ISO-время начала Слота: рабочий день + час:минута UTC */
function slotStartISO(hour: number, minute = 0): string {
  return `${tomorrowDate()}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00.000Z`
}

/** Тело Бронирования по умолчанию */
function bookingPayload(eventTypeId: string, overrides: Record<string, unknown> = {}) {
  return {
    eventTypeId,
    guestName: 'Иван Гость',
    startsAt: slotStartISO(10),
    ...overrides,
  }
}

describe('POST /api/bookings — создание Бронирования', () => {
  beforeEach(() => {
    clearBookings()
  })

  it('создаёт Бронирование по валидным данным — 201 с Токеном отмены', async () => {
    const eventType = await createEventType('Знакомство', 30)

    const response = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id),
    })

    expect(response.statusCode).toBe(201)

    const body = JSON.parse(response.body)
    expect(body).toHaveProperty('id')
    expect(body.eventTypeId).toBe(eventType.id)
    expect(body.eventTypeName).toBe('Знакомство')
    expect(body.guestName).toBe('Иван Гость')
    expect(body.startsAt).toBe(slotStartISO(10))
    expect(body.endsAt).toBe(slotStartISO(10, 30))
    // Токен отмены — UUID v4
    expect(body.cancelToken).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
    expect(body.cancelled).toBe(false)
    expect(body).toHaveProperty('createdAt')
  })

  it('сохраняет Тему разговора и возвращает её в обрезанном виде', async () => {
    const eventType = await createEventType('Тема разговора', 30)

    const response = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id, { topic: '  Обсуждение запуска  ' }),
    })

    expect(response.statusCode).toBe(201)
    const body = JSON.parse(response.body)
    expect(body.topic).toBe('Обсуждение запуска')
  })

  it('принимает тему граничной длины 1 и 200 символов', async () => {
    const eventType = await createEventType('Границы темы', 30)

    const oneChar = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id, { startsAt: slotStartISO(9), topic: 'а' }),
    })
    expect(oneChar.statusCode).toBe(201)
    expect(JSON.parse(oneChar.body).topic).toBe('а')

    const maxTopic = 'б'.repeat(200)
    const max = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id, { startsAt: slotStartISO(10), topic: maxTopic }),
    })
    expect(max.statusCode).toBe(201)
    expect(JSON.parse(max.body).topic).toBe(maxTopic)
  })

  it('отклоняет тему длиннее 200 символов: 400 validation-error, Бронирование не создаётся, Слот свободен', async () => {
    const eventType = await createEventType('Длинная тема', 30)

    const response = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id, { topic: 'а'.repeat(201) }),
    })

    expect(response.statusCode).toBe(400)
    const body = JSON.parse(response.body)
    expect(body.code).toBe('validation-error')
    expect(body).toHaveProperty('message')

    const list = await fastify.inject({ method: 'GET', url: '/api/bookings' })
    expect(JSON.parse(list.body)).toEqual([])

    // После ошибки валидации тот же Слот можно успешно забронировать
    const retry = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id, { topic: 'Корректная тема' }),
    })
    expect(retry.statusCode).toBe(201)
    expect(JSON.parse(retry.body).topic).toBe('Корректная тема')
  })

  it('отклоняет тему нестрокового типа: 400 validation-error и Слот остаётся свободным', async () => {
    const eventType = await createEventType('Нестроковая тема', 30)

    for (const invalidTopic of [123, true, {}, ['тема']]) {
      const response = await fastify.inject({
        method: 'POST',
        url: '/api/bookings',
        payload: bookingPayload(eventType.id, { topic: invalidTopic }),
      })
      expect(response.statusCode).toBe(400)
      expect(JSON.parse(response.body).code).toBe('validation-error')
    }

    const retry = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id),
    })
    expect(retry.statusCode).toBe(201)
    expect(JSON.parse(retry.body)).not.toHaveProperty('topic')
  })

  it('не возвращает поле topic при отсутствии, null, пустой или пробельной теме', async () => {
    const eventType = await createEventType('Без темы', 30)
    const variants: Array<Record<string, unknown>> = [
      {},
      { topic: null },
      { topic: '' },
      { topic: '   ' },
    ]

    for (let i = 0; i < variants.length; i++) {
      const response = await fastify.inject({
        method: 'POST',
        url: '/api/bookings',
        payload: bookingPayload(eventType.id, {
          startsAt: slotStartISO(9 + i),
          ...variants[i],
        }),
      })
      expect(response.statusCode).toBe(201)
      const body = JSON.parse(response.body)
      expect(body).not.toHaveProperty('topic')
    }
  })

  it('возвращает 409 slot-conflict, если первое Бронирование с темой занимает Слот', async () => {
    const eventType = await createEventType('Занятая тема', 30)

    const first = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id, { topic: 'Первая тема' }),
    })
    expect(first.statusCode).toBe(201)

    const second = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id, { guestName: 'Другой Гость', topic: 'Вторая тема' }),
    })
    expect(second.statusCode).toBe(409)
    expect(JSON.parse(second.body).code).toBe('slot-conflict')
  })

  it('отклоняет дату вне Окна записи независимо от корректной темы', async () => {
    const eventType = await createEventType('Окно с темой', 30)
    const future = new Date()
    future.setDate(future.getDate() + 14)
    const dateStr = future.toISOString().split('T')[0]

    const response = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id, {
        startsAt: `${dateStr}T10:00:00.000Z`,
        topic: 'Тема вне окна',
      }),
    })

    expect(response.statusCode).toBe(400)
    expect(JSON.parse(response.body).code).toBe('validation-error')
  })

  it('возвращает 409 slot-conflict, если Слот занят', async () => {
    const eventType = await createEventType('Собеседование', 30)

    // Первая запись на 10:00 — успешна
    const first = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id),
    })
    expect(first.statusCode).toBe(201)

    // Вторая запись на тот же Слот — конфликт
    const second = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id, { guestName: 'Другой Гость' }),
    })

    expect(second.statusCode).toBe(409)
    const body = JSON.parse(second.body)
    expect(body.code).toBe('slot-conflict')
    expect(body).toHaveProperty('message')
  })

  it('возвращает 400 при пустом имени Гостя', async () => {
    const eventType = await createEventType()

    const response = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id, { guestName: '' }),
    })

    expect(response.statusCode).toBe(400)
    const body = JSON.parse(response.body)
    expect(body.code).toBe('validation-error')
  })

  it('возвращает 400 при имени длиннее 100 символов', async () => {
    const eventType = await createEventType()

    const response = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id, { guestName: 'а'.repeat(101) }),
    })

    expect(response.statusCode).toBe(400)
  })

  it('возвращает 404 при несуществующем eventTypeId', async () => {
    const response = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload('00000000-0000-4000-8000-000000000000'),
    })

    expect(response.statusCode).toBe(404)
    const body = JSON.parse(response.body)
    expect(body.code).toBe('not-found')
  })

  it('возвращает 400 при дате вне Окна записи (15-й день)', async () => {
    const eventType = await createEventType()

    const future = new Date()
    future.setDate(future.getDate() + 14)
    const dateStr = future.toISOString().split('T')[0]

    const response = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id, { startsAt: `${dateStr}T10:00:00.000Z` }),
    })

    expect(response.statusCode).toBe(400)
    const body = JSON.parse(response.body)
    expect(body.code).toBe('validation-error')
  })

  it('возвращает 400 при неверном формате startsAt', async () => {
    const eventType = await createEventType()

    const response = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id, { startsAt: 'not-a-date' }),
    })

    expect(response.statusCode).toBe(400)
    const body = JSON.parse(response.body)
    expect(body.code).toBe('validation-error')
  })

  it('возвращает 400, если startsAt не совпадает с сеткой Слотов (09:15 при шаге 30 мин)', async () => {
    const eventType = await createEventType('Тип с шагом 30 минут', 30)

    const response = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id, { startsAt: slotStartISO(9, 15) }),
    })

    expect(response.statusCode).toBe(400)
    const body = JSON.parse(response.body)
    expect(body.code).toBe('validation-error')
  })

  it('возвращает 400, если startsAt вне рабочих часов (05:00 UTC = 08:00 Москва)', async () => {
    const eventType = await createEventType()

    // 05:00 UTC = 08:00 локального времени (Москва UTC+3) — вне рабочих часов (09:00-18:00)
    const response = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id, { startsAt: slotStartISO(5) }),
    })

    expect(response.statusCode).toBe(400)
  })

  it('отменённое Бронирование не занимает Слот', async () => {
    const eventType = await createEventType('Тип для отмены', 30)

    // Активная бронь на 10:00 — Слот занят
    const first = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id),
    })
    expect(first.statusCode).toBe(201)

    // Отменяем бронь напрямую через репозиторий (отмена по токену — тикет #11)
    const created = JSON.parse(first.body) as { id: string }
    const cancelledBooking: Booking = {
      id: created.id,
      eventTypeId: eventType.id,
      guestName: 'Иван Гость',
      startsAt: new Date(slotStartISO(10)),
      endsAt: new Date(slotStartISO(10, 30)),
      cancelToken: 'token-to-cancel',
      cancelled: true,
      createdAt: new Date(),
    }
    addBooking(cancelledBooking)

    // Повторная запись на тот же Слот — успешна, отменённая бронь не мешает
    const second = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id, { guestName: 'Другой Гость' }),
    })

    expect(second.statusCode).toBe(201)
  })

  it('два конкурентных запроса на один Слот: первый 201, второй 409', async () => {
    const eventType = await createEventType('Конкурентный тип', 30)

    // Оба запроса уходят одновременно; проверка занятости синхронна в event loop,
    // поэтому второй запрос увидит бронь первого
    const [first, second] = await Promise.all([
      fastify.inject({
        method: 'POST',
        url: '/api/bookings',
        payload: bookingPayload(eventType.id, { guestName: 'Гость Один' }),
      }),
      fastify.inject({
        method: 'POST',
        url: '/api/bookings',
        payload: bookingPayload(eventType.id, { guestName: 'Гость Два' }),
      }),
    ])

    const statuses = [first.statusCode, second.statusCode].sort()
    expect(statuses).toEqual([201, 409])

    const conflict = statuses[1] === 409 ? second : first
    const body = JSON.parse(conflict.body)
    expect(body.code).toBe('slot-conflict')
  })

  it('возвращает 409 slot-conflict, если Слот занят бронью другого Типа встречи', async () => {
    // Доменное правило (specification.md, раздел 1.3): интервалы броней не
    // пересекаются даже для разных Типов встречи — занятость глобальная
    const typeA = await createEventType('Тип А', 30)
    const typeB = await createEventType('Тип Б', 30)

    const first = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(typeA.id),
    })
    expect(first.statusCode).toBe(201)

    const second = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(typeB.id, { guestName: 'Другой Гость' }),
    })

    expect(second.statusCode).toBe(409)
    const body = JSON.parse(second.body)
    expect(body.code).toBe('slot-conflict')
    expect(body).toHaveProperty('message')
  })

  it('касание не считается пересечением: бронь Другого Типа сразу после занятого Слота успешна', async () => {
    // specification.md, раздел 3.2: полуоткрытые интервалы [start, end),
    // [10:00, 10:30) и [10:30, 11:00) не пересекаются
    const typeA = await createEventType('Тип А', 30)
    const typeB = await createEventType('Тип Б', 30)

    const first = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(typeA.id),
    })
    expect(first.statusCode).toBe(201)

    const second = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(typeB.id, { startsAt: slotStartISO(10, 30) }),
    })

    expect(second.statusCode).toBe(201)
  })

  it('Бронь + отмена одновременно: корректная обработка без двойной записи', async () => {
    // Раздел 4.3 плана тестов: конкурентные «Бронь + отмена» должны обрабатываться корректно
    const eventType = await createEventType('Конкурентный тип', 30)

    const existing = await fastify.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload(eventType.id),
    })
    expect(existing.statusCode).toBe(201)
    const existingToken = (JSON.parse(existing.body) as { cancelToken: string }).cancelToken

    // Одновременно: новая Бронь на тот же Слот и отмена существующей
    const [createRes, cancelRes] = await Promise.all([
      fastify.inject({
        method: 'POST',
        url: '/api/bookings',
        payload: bookingPayload(eventType.id, { guestName: 'Второй Гость' }),
      }),
      fastify.inject({
        method: 'DELETE',
        url: `/api/bookings/${existingToken}`,
      }),
    ])

    // Отмена всегда успешна (204)
    expect(cancelRes.statusCode).toBe(204)
    // Создание: 201, если отмена обработана первой, или 409, если Слот ещё был занят —
    // оба исхода корректны, главное — отсутствие двойной записи
    expect([201, 409]).toContain(createRes.statusCode)

    // Итоговое состояние согласовано: отменённая Бронь не видна Владельцу
    const list = await fastify.inject({ method: 'GET', url: '/api/bookings' })
    expect(list.statusCode).toBe(200)
    const items = JSON.parse(list.body) as { guestName: string }[]
    expect(items.map(b => b.guestName)).not.toContain('Иван Гость')
    if (createRes.statusCode === 201) {
      expect(items.map(b => b.guestName)).toContain('Второй Гость')
    }
  })
})
