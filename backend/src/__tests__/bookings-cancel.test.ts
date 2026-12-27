import { describe, it, expect, beforeEach } from 'vitest'
import { fastify } from '../server.js'
import { clearBookings } from '../repositories/bookings.js'

/** Создаёт Тип встречи через API */
async function createEventType(name = 'Тип для отмены', durationMinutes = 30) {
  const response = await fastify.inject({
    method: 'POST',
    url: '/api/event-types',
    payload: { name, durationMinutes },
  })
  expect(response.statusCode).toBe(201)
  return JSON.parse(response.body) as { id: string }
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

/** Создаёт Бронирование через API и возвращает { id, cancelToken } */
async function createBooking(
  eventTypeId: string,
  hour = 10,
  topic?: string,
): Promise<{ id: string; cancelToken: string }> {
  const response = await fastify.inject({
    method: 'POST',
    url: '/api/bookings',
    payload: {
      eventTypeId,
      guestName: 'Иван Гость',
      startsAt: slotStartISO(hour),
      ...(topic !== undefined ? { topic } : {}),
    },
  })
  expect(response.statusCode).toBe(201)
  const body = JSON.parse(response.body)
  return { id: body.id, cancelToken: body.cancelToken }
}

describe('Отмена Бронирования', () => {
  beforeEach(() => {
    clearBookings()
  })

  describe('Гость отменяет по Токену отмены', () => {
    it('возвращает 204 при валидном Токене', async () => {
      const eventType = await createEventType()
      const { cancelToken } = await createBooking(eventType.id)

      const response = await fastify.inject({
        method: 'DELETE',
        url: `/api/bookings/${cancelToken}`,
      })

      expect(response.statusCode).toBe(204)
    })

    it('возвращает 404 при несуществующем Токене', async () => {
      const response = await fastify.inject({
        method: 'DELETE',
        url: '/api/bookings/00000000-0000-4000-8000-000000000000',
      })

      expect(response.statusCode).toBe(404)
      const body = JSON.parse(response.body)
      expect(body.code).toBe('not-found')
    })

    it('возвращает 400 при неверном формате UUID', async () => {
      const response = await fastify.inject({
        method: 'DELETE',
        url: '/api/bookings/not-a-uuid',
      })

      expect(response.statusCode).toBe(400)
      const body = JSON.parse(response.body)
      expect(body.code).toBe('validation-error')
    })

    it('отмена по Токену работает для Бронирования с темой и освобождает Слот', async () => {
      const eventType = await createEventType('Тип с темой отмены', 30)
      const { cancelToken } = await createBooking(eventType.id, 10, 'Обсуждение запуска')

      const cancel = await fastify.inject({
        method: 'DELETE',
        url: `/api/bookings/${cancelToken}`,
      })
      expect(cancel.statusCode).toBe(204)

      const slots = await fastify.inject({
        method: 'GET',
        url: `/api/slots?eventTypeId=${eventType.id}&date=${tomorrowDate()}`,
      })
      const slotsBody = JSON.parse(slots.body) as Array<{ start: string }>
      expect(slotsBody.some(slot => slot.start === slotStartISO(10))).toBe(true)

      const rebook = await fastify.inject({
        method: 'POST',
        url: '/api/bookings',
        payload: {
          eventTypeId: eventType.id,
          guestName: 'Новый Гость',
          startsAt: slotStartISO(10),
        },
      })
      expect(rebook.statusCode).toBe(201)
    })

    it('возвращает 404 при повторной отмене', async () => {
      const eventType = await createEventType()
      const { cancelToken } = await createBooking(eventType.id)

      const first = await fastify.inject({
        method: 'DELETE',
        url: `/api/bookings/${cancelToken}`,
      })
      expect(first.statusCode).toBe(204)

      const second = await fastify.inject({
        method: 'DELETE',
        url: `/api/bookings/${cancelToken}`,
      })
      expect(second.statusCode).toBe(404)
    })
  })

  describe('Владелец отменяет по id Бронирования', () => {
    it('возвращает 204 при валидном id', async () => {
      const eventType = await createEventType()
      const { id } = await createBooking(eventType.id)

      const response = await fastify.inject({
        method: 'DELETE',
        url: `/api/bookings/${id}`,
      })

      expect(response.statusCode).toBe(204)
    })

    it('возвращает 404 при несуществующем id', async () => {
      const response = await fastify.inject({
        method: 'DELETE',
        url: '/api/bookings/11111111-1111-4111-8111-111111111111',
      })

      expect(response.statusCode).toBe(404)
      const body = JSON.parse(response.body)
      expect(body.code).toBe('not-found')
    })

    it('отмена Владельцем работает для Бронирования с темой независимо от наличия темы', async () => {
      const eventType = await createEventType('Тип с темой владельца', 30)
      const { id } = await createBooking(eventType.id, 10, 'Обсуждение запуска')

      const cancel = await fastify.inject({
        method: 'DELETE',
        url: `/api/bookings/${id}`,
      })
      expect(cancel.statusCode).toBe(204)

      const list = await fastify.inject({ method: 'GET', url: '/api/bookings' })
      expect(JSON.parse(list.body)).toEqual([])
    })

    it('возвращает 404 при повторной отмене по id', async () => {
      const eventType = await createEventType()
      const { id } = await createBooking(eventType.id)

      const first = await fastify.inject({
        method: 'DELETE',
        url: `/api/bookings/${id}`,
      })
      expect(first.statusCode).toBe(204)

      const second = await fastify.inject({
        method: 'DELETE',
        url: `/api/bookings/${id}`,
      })
      expect(second.statusCode).toBe(404)
    })
  })

  describe('Освобождение Слота', () => {
    it('отменённое Бронирование освобождает Слот: он снова доступен для записи', async () => {
      const eventType = await createEventType('Тип со слотом', 30)
      const { cancelToken } = await createBooking(eventType.id, 10)

      // Слот занят: повторная запись на 10:00 — конфликт
      const conflict = await fastify.inject({
        method: 'POST',
        url: '/api/bookings',
        payload: {
          eventTypeId: eventType.id,
          guestName: 'Другой Гость',
          startsAt: slotStartISO(10),
        },
      })
      expect(conflict.statusCode).toBe(409)

      // Отмена по Токену
      const cancel = await fastify.inject({
        method: 'DELETE',
        url: `/api/bookings/${cancelToken}`,
      })
      expect(cancel.statusCode).toBe(204)

      // Слот снова виден в выдаче /api/slots
      const slots = await fastify.inject({
        method: 'GET',
        url: `/api/slots?eventTypeId=${eventType.id}&date=${tomorrowDate()}`,
      })
      expect(slots.statusCode).toBe(200)
      const slotsBody = JSON.parse(slots.body) as Array<{ start: string }>
      expect(slotsBody.some(slot => slot.start === slotStartISO(10))).toBe(true)

      // Повторная запись на тот же Слот — успешна
      const rebook = await fastify.inject({
        method: 'POST',
        url: '/api/bookings',
        payload: {
          eventTypeId: eventType.id,
          guestName: 'Третий Гость',
          startsAt: slotStartISO(10),
        },
      })
      expect(rebook.statusCode).toBe(201)
    })
  })
})
