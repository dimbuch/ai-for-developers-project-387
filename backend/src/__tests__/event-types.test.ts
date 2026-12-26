import { describe, it, expect } from 'vitest'
import { fastify } from '../server.js'
import { addBooking, clearBookings } from '../repositories/bookings.js'
import type { Booking } from '../domain/types.js'

describe('GET /api/event-types', () => {
  it('возвращает 200 и массив Типов встречи', async () => {
    const response = await fastify.inject({
      method: 'GET',
      url: '/api/event-types',
    })

    expect(response.statusCode).toBe(200)

    const body = JSON.parse(response.body)
    expect(Array.isArray(body)).toBe(true)
  })

  it('структура ответа совпадает со схемой EventType из контракта', async () => {
    const response = await fastify.inject({
      method: 'GET',
      url: '/api/event-types',
    })

    const body = JSON.parse(response.body)

    // Пустой массив на этом шаге — доменная логика в тикетах «Домен» и «Типы встречи».
    // Проверяем, что при непустом ответе каждый элемент соответствует EventType.
    for (const eventType of body) {
      expect(eventType).toHaveProperty('id')
      expect(eventType).toHaveProperty('name')
      expect(eventType).toHaveProperty('durationMinutes')
      expect([15, 30, 45, 60]).toContain(eventType.durationMinutes)
    }
  })
})

describe('POST /api/event-types', () => {
  it('создаёт новый Тип встречи с валидными данными', async () => {
    const response = await fastify.inject({
      method: 'POST',
      url: '/api/event-types',
      payload: {
        name: 'Знакомство',
        description: 'Краткая презентация',
        durationMinutes: 30
      }
    })

    expect(response.statusCode).toBe(201)

    const body = JSON.parse(response.body)
    expect(body).toHaveProperty('id')
    expect(body.name).toBe('Знакомство')
    expect(body.description).toBe('Краткая презентация')
    expect(body.durationMinutes).toBe(30)
  })

  it('возвращает 400 при пустом имени', async () => {
    const response = await fastify.inject({
      method: 'POST',
      url: '/api/event-types',
      payload: {
        name: '',
        durationMinutes: 30
      }
    })

    expect(response.statusCode).toBe(400)

    const body = JSON.parse(response.body)
    expect(body).toHaveProperty('code')
    expect(body).toHaveProperty('message')
  })

  it('возвращает 400 при невалидной длительности', async () => {
    const response = await fastify.inject({
      method: 'POST',
      url: '/api/event-types',
      payload: {
        name: 'Тест',
        durationMinutes: 20
      }
    })

    expect(response.statusCode).toBe(400)

    const body = JSON.parse(response.body)
    expect(body).toHaveProperty('code')
    expect(body).toHaveProperty('message')
  })

  it('создаёт Тип встречи без описания', async () => {
    const response = await fastify.inject({
      method: 'POST',
      url: '/api/event-types',
      payload: {
        name: 'Быстрый созвон',
        durationMinutes: 15
      }
    })

    expect(response.statusCode).toBe(201)

    const body = JSON.parse(response.body)
    expect(body.description).toBeUndefined()
  })
})

describe('PUT /api/event-types/:id', () => {
  it('обновляет существующий Тип встречи', async () => {
    // Создаём Тип встречи
    const createResponse = await fastify.inject({
      method: 'POST',
      url: '/api/event-types',
      payload: {
        name: 'Старое название',
        durationMinutes: 60
      }
    })

    const created = JSON.parse(createResponse.body)

    // Обновляем
    const updateResponse = await fastify.inject({
      method: 'PUT',
      url: `/api/event-types/${created.id}`,
      payload: {
        name: 'Новое название',
        description: 'Обновлённое описание',
        durationMinutes: 45
      }
    })

    expect(updateResponse.statusCode).toBe(200)

    const updated = JSON.parse(updateResponse.body)
    expect(updated.id).toBe(created.id)
    expect(updated.name).toBe('Новое название')
    expect(updated.description).toBe('Обновлённое описание')
    expect(updated.durationMinutes).toBe(45)
  })

  it('возвращает 404 для несуществующего ID', async () => {
    const response = await fastify.inject({
      method: 'PUT',
      url: '/api/event-types/00000000-0000-4000-8000-000000000000',
      payload: {
        name: 'Тест',
        durationMinutes: 30
      }
    })

    expect(response.statusCode).toBe(404)

    const body = JSON.parse(response.body)
    expect(body.code).toBe('not-found')
  })

  it('возвращает 400 при невалидных данных', async () => {
    // Создаём Тип встречи
    const createResponse = await fastify.inject({
      method: 'POST',
      url: '/api/event-types',
      payload: {
        name: 'Тест',
        durationMinutes: 30
      }
    })

    const created = JSON.parse(createResponse.body)

    // Пытаемся обновить с невалидными данными
    const updateResponse = await fastify.inject({
      method: 'PUT',
      url: `/api/event-types/${created.id}`,
      payload: {
        name: '',
        durationMinutes: 25
      }
    })

    expect(updateResponse.statusCode).toBe(400)
  })
})

describe('DELETE /api/event-types/:id', () => {
  it('удаляет Тип встречи без броней', async () => {
    // Создаём Тип встречи
    const createResponse = await fastify.inject({
      method: 'POST',
      url: '/api/event-types',
      payload: {
        name: 'Временный тип',
        durationMinutes: 30
      }
    })

    const created = JSON.parse(createResponse.body)

    // Удаляем
    const deleteResponse = await fastify.inject({
      method: 'DELETE',
      url: `/api/event-types/${created.id}`
    })

    expect(deleteResponse.statusCode).toBe(204)

    // Проверяем, что больше не в списке
    const listResponse = await fastify.inject({
      method: 'GET',
      url: '/api/event-types'
    })

    const list: Array<{ id: string }> = JSON.parse(listResponse.body)
    expect(list.find(et => et.id === created.id)).toBeUndefined()
  })

  it('возвращает 404 для несуществующего ID', async () => {
    const response = await fastify.inject({
      method: 'DELETE',
      url: '/api/event-types/00000000-0000-4000-8000-000000000000'
    })

    expect(response.statusCode).toBe(404)

    const body = JSON.parse(response.body)
    expect(body.code).toBe('not-found')
  })

  it('возвращает 409 при наличии активных броней на Тип встречи', async () => {
    // Создаём Тип встречи
    const createResponse = await fastify.inject({
      method: 'POST',
      url: '/api/event-types',
      payload: {
        name: 'Тип с бронированием',
        durationMinutes: 30
      }
    })

    const created = JSON.parse(createResponse.body)

    // Добавляем активную бронь через репозиторий
    const booking: Booking = {
      id: 'booking-conflict-1',
      eventTypeId: created.id,
      guestName: 'Гость',
      startsAt: new Date(),
      endsAt: new Date(Date.now() + 30 * 60 * 1000),
      cancelToken: 'token-conflict-1',
      cancelled: false,
      createdAt: new Date()
    }
    addBooking(booking)

    // Пытаемся удалить
    const deleteResponse = await fastify.inject({
      method: 'DELETE',
      url: `/api/event-types/${created.id}`
    })

    expect(deleteResponse.statusCode).toBe(409)

    const body = JSON.parse(deleteResponse.body)
    expect(body.code).toBe('conflict')
    expect(body).toHaveProperty('message')

    // Убираем бронь, чтобы не влиять на другие тесты
    clearBookings()
  })

  it('позволяет удалить Тип встречи после отмены брони', async () => {
    // Создаём Тип встречи
    const createResponse = await fastify.inject({
      method: 'POST',
      url: '/api/event-types',
      payload: {
        name: 'Тип с отменённой бронью',
        durationMinutes: 30
      }
    })

    const created = JSON.parse(createResponse.body)

    // Бронь отменена — не должна блокировать удаление
    const booking: Booking = {
      id: 'booking-cancelled-1',
      eventTypeId: created.id,
      guestName: 'Гость',
      startsAt: new Date(),
      endsAt: new Date(Date.now() + 30 * 60 * 1000),
      cancelToken: 'token-cancelled-1',
      cancelled: true,
      createdAt: new Date()
    }
    addBooking(booking)

    const deleteResponse = await fastify.inject({
      method: 'DELETE',
      url: `/api/event-types/${created.id}`
    })

    expect(deleteResponse.statusCode).toBe(204)

    clearBookings()
  })
})