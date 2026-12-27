import { describe, it, expect, beforeEach } from 'vitest'
import { fastify } from '../server.js'
import { addBooking, clearBookings } from '../repositories/bookings.js'
import type { Booking } from '../domain/types.js'

/** Создаёт Тип встречи через API */
async function createEventType(name: string, durationMinutes = 30) {
  const response = await fastify.inject({
    method: 'POST',
    url: '/api/event-types',
    payload: { name, durationMinutes },
  })
  expect(response.statusCode).toBe(201)
  return JSON.parse(response.body) as { id: string; name: string }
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

/** Создаёт Бронирование через API */
async function createBooking(
  eventTypeId: string,
  guestName: string,
  hour: number,
  topic?: string,
) {
  const response = await fastify.inject({
    method: 'POST',
    url: '/api/bookings',
    payload: {
      eventTypeId,
      guestName,
      startsAt: slotStartISO(hour),
      ...(topic !== undefined ? { topic } : {}),
    },
  })
  expect(response.statusCode).toBe(201)
  return JSON.parse(response.body) as { id: string; cancelToken: string }
}

/** Тело элемента списка бронирований */
type OwnerBooking = {
  id: string
  eventTypeId: string
  eventTypeName: string
  guestName: string
  topic?: string
  startsAt: string
  endsAt: string
  cancelled: boolean
  createdAt: string
}

describe('GET /api/bookings — предстоящие Бронирования Владельца', () => {
  beforeEach(() => {
    clearBookings()
  })

  it('возвращает пустой список, когда бронирований нет', async () => {
    const response = await fastify.inject({
      method: 'GET',
      url: '/api/bookings',
    })

    expect(response.statusCode).toBe(200)
    expect(JSON.parse(response.body)).toEqual([])
  })

  it('возвращает список с данными: название Типа, имя Гостя, время', async () => {
    const eventType = await createEventType('Знакомство')
    await createBooking(eventType.id, 'Иван Гость', 10)

    const response = await fastify.inject({
      method: 'GET',
      url: '/api/bookings',
    })

    expect(response.statusCode).toBe(200)
    const body = JSON.parse(response.body) as OwnerBooking[]
    expect(body).toHaveLength(1)
    expect(body[0].eventTypeName).toBe('Знакомство')
    expect(body[0].guestName).toBe('Иван Гость')
    expect(body[0].startsAt).toBe(slotStartISO(10))
    expect(body[0].cancelled).toBe(false)
  })

  it('возвращает topic для Бронирования с темой и не содержит поле topic без темы', async () => {
    const eventType = await createEventType('Темы в списке')
    await createBooking(eventType.id, 'Гость с темой', 10, '  Обсуждение запуска  ')
    await createBooking(eventType.id, 'Гость без темы', 11)

    const response = await fastify.inject({
      method: 'GET',
      url: '/api/bookings',
    })

    expect(response.statusCode).toBe(200)
    const body = JSON.parse(response.body) as OwnerBooking[]
    const withTopic = body.find(b => b.guestName === 'Гость с темой')
    const withoutTopic = body.find(b => b.guestName === 'Гость без темы')
    expect(withTopic?.topic).toBe('Обсуждение запуска')
    expect(withoutTopic).toBeDefined()
    expect(withoutTopic).not.toHaveProperty('topic')
  })

  it('корректно отдаёт старое Бронирование без поля topic', async () => {
    const eventType = await createEventType('Старая бронь')
    const oldBooking: Booking = {
      id: '11111111-1111-4111-8111-111111111111',
      eventTypeId: eventType.id,
      guestName: 'Старый Гость',
      startsAt: new Date(slotStartISO(10)),
      endsAt: new Date(slotStartISO(10, 30)),
      cancelToken: '22222222-2222-4222-8222-222222222222',
      cancelled: false,
      createdAt: new Date(),
    }
    addBooking(oldBooking)

    const response = await fastify.inject({
      method: 'GET',
      url: '/api/bookings',
    })

    expect(response.statusCode).toBe(200)
    const body = JSON.parse(response.body) as OwnerBooking[]
    expect(body).toHaveLength(1)
    expect(body[0].guestName).toBe('Старый Гость')
    expect(body[0]).not.toHaveProperty('topic')
  })

  it('сортирует Бронирования по времени начала', async () => {
    const eventType = await createEventType('Сортировка')
    // Создаём в обратном порядке: 11:00, затем 10:00
    await createBooking(eventType.id, 'Поздний Гость', 11)
    await createBooking(eventType.id, 'Ранний Гость', 10)

    const response = await fastify.inject({
      method: 'GET',
      url: '/api/bookings',
    })

    const body = JSON.parse(response.body) as OwnerBooking[]
    expect(body.map(b => b.guestName)).toEqual(['Ранний Гость', 'Поздний Гость'])
    expect(new Date(body[0].startsAt).getTime()).toBeLessThan(new Date(body[1].startsAt).getTime())
  })

  it('фильтрует по eventTypeId', async () => {
    const type1 = await createEventType('Тип один')
    const type2 = await createEventType('Тип два')
    await createBooking(type1.id, 'Гость первого типа', 10)
    await createBooking(type2.id, 'Гость второго типа', 11)

    const response = await fastify.inject({
      method: 'GET',
      url: `/api/bookings?eventTypeId=${type1.id}`,
    })

    expect(response.statusCode).toBe(200)
    const body = JSON.parse(response.body) as OwnerBooking[]
    expect(body).toHaveLength(1)
    expect(body[0].eventTypeId).toBe(type1.id)
    expect(body[0].guestName).toBe('Гость первого типа')
  })

  it('фильтрует по from (нижняя граница периода)', async () => {
    const eventType = await createEventType('Фильтр по дате')
    await createBooking(eventType.id, 'Утренний Гость', 10)
    await createBooking(eventType.id, 'Дневной Гость', 14)

    // from — после 10:00: остаётся только дневная бронь
    const fromTime = `${tomorrowDate()}T10:30:00.000Z`
    const response = await fastify.inject({
      method: 'GET',
      url: `/api/bookings?from=${encodeURIComponent(fromTime)}`,
    })

    expect(response.statusCode).toBe(200)
    const body = JSON.parse(response.body) as OwnerBooking[]
    expect(body).toHaveLength(1)
    expect(body[0].guestName).toBe('Дневной Гость')
  })

  it('возвращает 404 при несуществующем eventTypeId в фильтре', async () => {
    const response = await fastify.inject({
      method: 'GET',
      url: '/api/bookings?eventTypeId=00000000-0000-4000-8000-000000000000',
    })

    expect(response.statusCode).toBe(404)
  })

  it('возвращает 400 при невалидном формате from', async () => {
    const response = await fastify.inject({
      method: 'GET',
      url: '/api/bookings?from=not-a-date',
    })

    expect(response.statusCode).toBe(400)
    const body = JSON.parse(response.body)
    expect(body.code).toBe('validation-error')
  })

  it('не включает отменённые Бронирования', async () => {
    const eventType = await createEventType('Тип с отменой')
    const { id } = await createBooking(eventType.id, 'Гость который отменил', 10)
    await createBooking(eventType.id, 'Активный Гость', 11)

    // Отмена первой брони
    const cancel = await fastify.inject({
      method: 'DELETE',
      url: `/api/bookings/${id}`,
    })
    expect(cancel.statusCode).toBe(204)

    const response = await fastify.inject({
      method: 'GET',
      url: '/api/bookings',
    })

    const body = JSON.parse(response.body) as OwnerBooking[]
    expect(body).toHaveLength(1)
    expect(body[0].guestName).toBe('Активный Гость')
  })

  it('не возвращает Токен отмены в списке', async () => {
    const eventType = await createEventType('Тип без утечки токена')
    await createBooking(eventType.id, 'Иван Гость', 10)

    const response = await fastify.inject({
      method: 'GET',
      url: '/api/bookings',
    })

    const body = JSON.parse(response.body) as OwnerBooking[]
    expect(body).toHaveLength(1)
    expect(body[0]).not.toHaveProperty('cancelToken')
  })
})
