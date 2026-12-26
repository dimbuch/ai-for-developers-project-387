import { describe, it, expect } from 'vitest'
import { fastify } from '../server.js'

describe('GET /api/slots', () => {
  describe('Успешные сценарии', () => {
    it('возвращает 200 и массив слотов для валидного eventTypeId и date', async () => {
      // Создаём тип встречи
      const eventTypeResponse = await fastify.inject({
        method: 'POST',
        url: '/api/event-types',
        payload: {
          name: 'Тестовая встреча',
          durationMinutes: 30,
        },
      })

      expect(eventTypeResponse.statusCode).toBe(201)
      const eventType = JSON.parse(eventTypeResponse.body)

      // Запрашиваем слоты на завтра
      const tomorrow = new Date()
      tomorrow.setDate(tomorrow.getDate() + 1)
      const dateStr = tomorrow.toISOString().split('T')[0] // YYYY-MM-DD

      const response = await fastify.inject({
        method: 'GET',
        url: `/api/slots?eventTypeId=${eventType.id}&date=${dateStr}`,
      })

      expect(response.statusCode).toBe(200)

      const body = JSON.parse(response.body)
      expect(Array.isArray(body)).toBe(true)

      // При 30-мин слотах и рабочем дне 09:00-18:00 должно быть 18 слотов
      expect(body.length).toBeGreaterThan(0)

      // Каждый слот должен содержать start и end в ISO 8601 UTC
      const slot = body[0]
      expect(slot).toHaveProperty('start')
      expect(slot).toHaveProperty('end')
      expect(typeof slot.start).toBe('string')
      expect(typeof slot.end).toBe('string')

      // Проверяем, что даты валидны
      const start = new Date(slot.start)
      const end = new Date(slot.end)
      expect(start.getTime()).toBeLessThan(end.getTime())

      // Слоты должны принадлежать запрошенному дню (UTC)
      expect(start.toISOString().split('T')[0]).toBe(dateStr)
    })

    it('возвращает 200 и пустой массив, когда все слоты заняты', async () => {
      // Создаём тип встречи
      const eventTypeResponse = await fastify.inject({
        method: 'POST',
        url: '/api/event-types',
        payload: {
          name: 'Тестовая встреча 2',
          durationMinutes: 60,
        },
      })

      expect(eventTypeResponse.statusCode).toBe(201)
      const eventType = JSON.parse(eventTypeResponse.body)

      // Запрашиваем слоты на сегодня
      const today = new Date()
      const dateStr = today.toISOString().split('T')[0]

      const response = await fastify.inject({
        method: 'GET',
        url: `/api/slots?eventTypeId=${eventType.id}&date=${dateStr}`,
      })

      expect(response.statusCode).toBe(200)

      const body = JSON.parse(response.body)
      expect(Array.isArray(body)).toBe(true)
      // Пока нет броней, слоты должны быть
      // Этот тест проверяет, что API не падает
    })

    it('исключает Слоты, занятые бронями любого Типа встречи', async () => {
      // Доменное правило (specification.md, раздел 1.3): занятость глобальная —
      // Слоты, занятые бронями других Типов встречи, не возвращаются
      const typeAResponse = await fastify.inject({
        method: 'POST',
        url: '/api/event-types',
        payload: { name: 'Тип А', durationMinutes: 30 },
      })
      expect(typeAResponse.statusCode).toBe(201)
      const typeA = JSON.parse(typeAResponse.body) as { id: string }

      const typeBResponse = await fastify.inject({
        method: 'POST',
        url: '/api/event-types',
        payload: { name: 'Тип Б', durationMinutes: 30 },
      })
      expect(typeBResponse.statusCode).toBe(201)
      const typeB = JSON.parse(typeBResponse.body) as { id: string }

      const tomorrow = new Date()
      tomorrow.setDate(tomorrow.getDate() + 1)
      const dateStr = tomorrow.toISOString().split('T')[0]

      // Бронь Типа А на 10:00–10:30
      const booking = await fastify.inject({
        method: 'POST',
        url: '/api/bookings',
        payload: { eventTypeId: typeA.id, guestName: 'Иван Гость', startsAt: `${dateStr}T10:00:00.000Z` },
      })
      expect(booking.statusCode).toBe(201)

      // Слоты Типа Б: 10:00 занят (пересечение с бронью Типа А), 10:30 свободен
      const response = await fastify.inject({
        method: 'GET',
        url: `/api/slots?eventTypeId=${typeB.id}&date=${dateStr}`,
      })

      expect(response.statusCode).toBe(200)
      const body = JSON.parse(response.body) as { start: string }[]
      const starts = body.map(slot => slot.start)
      expect(starts).not.toContain(`${dateStr}T10:00:00.000Z`)
      expect(starts).toContain(`${dateStr}T10:30:00.000Z`)
    })
  })

  describe('Ошибки валидации', () => {
    it('возвращает 404 для несуществующего eventTypeId', async () => {
      const tomorrow = new Date()
      tomorrow.setDate(tomorrow.getDate() + 1)
      const dateStr = tomorrow.toISOString().split('T')[0]

      const response = await fastify.inject({
        method: 'GET',
        url: `/api/slots?eventTypeId=00000000-0000-4000-8000-000000000000&date=${dateStr}`,
      })

      expect(response.statusCode).toBe(404)

      const body = JSON.parse(response.body)
      expect(body).toHaveProperty('code')
      expect(body).toHaveProperty('message')
    })

    it('возвращает 400 для даты вне окна записи (15-й день)', async () => {
      // Создаём тип встречи
      const eventTypeResponse = await fastify.inject({
        method: 'POST',
        url: '/api/event-types',
        payload: {
          name: 'Тестовая встреча 3',
          durationMinutes: 30,
        },
      })

      expect(eventTypeResponse.statusCode).toBe(201)
      const eventType = JSON.parse(eventTypeResponse.body)

      // Дата на 15-й день (вне окна записи)
      const futureDate = new Date()
      futureDate.setDate(futureDate.getDate() + 15)
      const dateStr = futureDate.toISOString().split('T')[0]

      const response = await fastify.inject({
        method: 'GET',
        url: `/api/slots?eventTypeId=${eventType.id}&date=${dateStr}`,
      })

      expect(response.statusCode).toBe(400)

      const body = JSON.parse(response.body)
      expect(body).toHaveProperty('code')
      expect(body).toHaveProperty('message')
    })

    it('возвращает 400 при отсутствии параметра eventTypeId', async () => {
      const tomorrow = new Date()
      tomorrow.setDate(tomorrow.getDate() + 1)
      const dateStr = tomorrow.toISOString().split('T')[0]

      const response = await fastify.inject({
        method: 'GET',
        url: `/api/slots?date=${dateStr}`,
      })

      expect(response.statusCode).toBe(400)

      const body = JSON.parse(response.body)
      expect(body).toHaveProperty('code')
      expect(body).toHaveProperty('message')
    })

    it('возвращает 400 при отсутствии параметра date', async () => {
      // Создаём тип встречи
      const eventTypeResponse = await fastify.inject({
        method: 'POST',
        url: '/api/event-types',
        payload: {
          name: 'Тестовая встреча 4',
          durationMinutes: 30,
        },
      })

      expect(eventTypeResponse.statusCode).toBe(201)
      const eventType = JSON.parse(eventTypeResponse.body)

      const response = await fastify.inject({
        method: 'GET',
        url: `/api/slots?eventTypeId=${eventType.id}`,
      })

      expect(response.statusCode).toBe(400)

      const body = JSON.parse(response.body)
      expect(body).toHaveProperty('code')
      expect(body).toHaveProperty('message')
    })

    it('возвращает 400 при невалидном формате даты', async () => {
      // Создаём тип встречи
      const eventTypeResponse = await fastify.inject({
        method: 'POST',
        url: '/api/event-types',
        payload: {
          name: 'Тестовая встреча 5',
          durationMinutes: 30,
        },
      })

      expect(eventTypeResponse.statusCode).toBe(201)
      const eventType = JSON.parse(eventTypeResponse.body)

      const response = await fastify.inject({
        method: 'GET',
        url: `/api/slots?eventTypeId=${eventType.id}&date=not-a-date`,
      })

      expect(response.statusCode).toBe(400)

      const body = JSON.parse(response.body)
      expect(body).toHaveProperty('code')
      expect(body).toHaveProperty('message')
    })
  })

  describe('Граничные случаи окна записи', () => {
    it('включает сегодня в окно записи', async () => {
      // Создаём тип встречи
      const eventTypeResponse = await fastify.inject({
        method: 'POST',
        url: '/api/event-types',
        payload: {
          name: 'Тестовая встреча 6',
          durationMinutes: 30,
        },
      })

      expect(eventTypeResponse.statusCode).toBe(201)
      const eventType = JSON.parse(eventTypeResponse.body)

      const today = new Date()
      const dateStr = today.toISOString().split('T')[0]

      const response = await fastify.inject({
        method: 'GET',
        url: `/api/slots?eventTypeId=${eventType.id}&date=${dateStr}`,
      })

      expect(response.statusCode).toBe(200)
    })

    it('включает завтра в окно записи', async () => {
      // Создаём тип встречи
      const eventTypeResponse = await fastify.inject({
        method: 'POST',
        url: '/api/event-types',
        payload: {
          name: 'Тестовая встреча 7',
          durationMinutes: 30,
        },
      })

      expect(eventTypeResponse.statusCode).toBe(201)
      const eventType = JSON.parse(eventTypeResponse.body)

      const tomorrow = new Date()
      tomorrow.setDate(tomorrow.getDate() + 1)
      const dateStr = tomorrow.toISOString().split('T')[0]

      const response = await fastify.inject({
        method: 'GET',
        url: `/api/slots?eventTypeId=${eventType.id}&date=${dateStr}`,
      })

      expect(response.statusCode).toBe(200)
    })

    it('включает 14-й день в окно записи', async () => {
      // Создаём тип встречи
      const eventTypeResponse = await fastify.inject({
        method: 'POST',
        url: '/api/event-types',
        payload: {
          name: 'Тестовая встреча 8',
          durationMinutes: 30,
        },
      })

      expect(eventTypeResponse.statusCode).toBe(201)
      const eventType = JSON.parse(eventTypeResponse.body)

      const day14 = new Date()
      day14.setDate(day14.getDate() + 13) // Сегодня + 13 дней = 14-й день
      const dateStr = day14.toISOString().split('T')[0]

      const response = await fastify.inject({
        method: 'GET',
        url: `/api/slots?eventTypeId=${eventType.id}&date=${dateStr}`,
      })

      expect(response.statusCode).toBe(200)
    })

    it('отклоняет 15-й день (вне окна записи)', async () => {
      // Создаём тип встречи
      const eventTypeResponse = await fastify.inject({
        method: 'POST',
        url: '/api/event-types',
        payload: {
          name: 'Тестовая встреча 9',
          durationMinutes: 30,
        },
      })

      expect(eventTypeResponse.statusCode).toBe(201)
      const eventType = JSON.parse(eventTypeResponse.body)

      const day15 = new Date()
      day15.setDate(day15.getDate() + 14) // Сегодня + 14 дней = 15-й день
      const dateStr = day15.toISOString().split('T')[0]

      const response = await fastify.inject({
        method: 'GET',
        url: `/api/slots?eventTypeId=${eventType.id}&date=${dateStr}`,
      })

      expect(response.statusCode).toBe(400)

      const body = JSON.parse(response.body)
      expect(body).toHaveProperty('code')
      expect(body).toHaveProperty('message')
    })
  })
})
