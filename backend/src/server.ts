import Fastify from 'fastify'
import cors from '@fastify/cors'
import fastifyStatic from '@fastify/static'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import {
  getAllEventTypes,
  getEventTypeById,
  createEventType,
  updateEventType,
  deleteEventType,
} from './repositories/event-types.js'
import { getBookingsByEventType, getActiveBookings, addBooking, getAllBookings, getBookingById, getBookingByCancelToken, updateBooking } from './repositories/bookings.js'
import { generateSlots } from './domain/slots.js'
import { filterAvailableSlots } from './domain/filter-slots.js'
import { isValidBookingWindow, isValidDuration, isValidGuestName, isValidUUID, parseBookingTopic } from './domain/validation.js'
import { DEFAULT_WORKING_HOURS, BOOKING_WINDOW_DAYS } from './domain/types.js'
import type { Booking, DurationMinutes } from './domain/types.js'

const fastify = Fastify({
  logger: true
})

// Разрешаем CORS для фронтенда
await fastify.register(cors, {
  origin: true
})

// Раздача статических файлов фронтенда (для продакшена в Docker)
const staticDir = process.env.STATIC_DIR
if (staticDir) {
  await fastify.register(fastifyStatic, {
    root: join(process.cwd(), staticDir),
    prefix: '/',
  })

  // SPA fallback: все не-API маршруты отдают index.html
  fastify.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api/')) {
      return reply.code(404).send({ code: 'not-found', message: 'Ресурс не найден' })
    }
    return reply.sendFile('index.html')
  })
}

// Тело запроса создания/обновления Типа встречи: поля unknown — валидируются в рантайме
type EventTypeBody = {
  name?: unknown
  description?: unknown
  durationMinutes?: unknown
}

type ValidatedEventTypeInput = {
  name: string
  description?: string
  durationMinutes: DurationMinutes
}

/**
 * Валидация тела запроса Типа встречи по контракту:
 * name — строка от 1 до 100 символов, durationMinutes — из enum (15, 30, 45, 60).
 */
function validateEventTypeInput(body: EventTypeBody): ValidatedEventTypeInput | null {
  const { name, description, durationMinutes } = body

  if (typeof name !== 'string') return null
  const trimmedName = name.trim()
  if (trimmedName.length < 1 || trimmedName.length > 100) return null

  if (!isValidDuration(durationMinutes)) return null

  const trimmedDescription = typeof description === 'string' ? description.trim() : ''

  return {
    name: trimmedName,
    description: trimmedDescription !== '' ? trimmedDescription : undefined,
    durationMinutes,
  }
}

/**
 * Рабочие часы (09:00–18:00 в TZ сервера) для дня заданной даты.
 * Дата приходит как plainDate (YYYY-MM-DD) или ISO-дата и парсится в полночь UTC.
 * Используем локальные компоненты дня (getHours, getMinutes) для работы в TZ сервера.
 */
function workingHoursForDay(date: Date): { start: Date; end: Date } {
  const year = date.getFullYear()
  const month = date.getMonth()
  const day = date.getDate()

  return {
    start: new Date(year, month, day, DEFAULT_WORKING_HOURS.start.getHours(), DEFAULT_WORKING_HOURS.start.getMinutes()),
    end: new Date(year, month, day, DEFAULT_WORKING_HOURS.end.getHours(), DEFAULT_WORKING_HOURS.end.getMinutes()),
  }
}

/** Тело запроса создания Бронирования: поля unknown — валидируются в рантайме */
type BookingBody = {
  eventTypeId?: unknown
  guestName?: unknown
  topic?: unknown
  startsAt?: unknown
}

// Health-check эндпоинт
fastify.get('/health', async () => {
  return { status: 'ok', timestamp: new Date().toISOString() }
})

// ─── CRUD Типов встречи ───────────────────────────────────────────────────────

// GET /api/event-types — список всех Типов встречи
fastify.get('/api/event-types', async () => {
  return getAllEventTypes()
})

// POST /api/event-types — создание нового Типа встречи
fastify.post<{ Body: EventTypeBody }>('/api/event-types', async (request, reply) => {
  const validated = validateEventTypeInput(request.body ?? {})
  if (validated === null) {
    return reply.code(400).send({
      code: 'validation-error',
      message: 'Название должно быть строкой от 1 до 100 символов, длительность — 15, 30, 45 или 60 минут',
    })
  }

  const eventType = createEventType(validated)
  return reply.code(201).send(eventType)
})

// PUT /api/event-types/:id — изменение существующего Типа встречи
fastify.put<{ Params: { id: string }; Body: EventTypeBody }>('/api/event-types/:id', async (request, reply) => {
  const { id } = request.params

  if (!getEventTypeById(id)) {
    return reply.code(404).send({
      code: 'not-found',
      message: 'Тип встречи не найден',
    })
  }

  const validated = validateEventTypeInput(request.body ?? {})
  if (validated === null) {
    return reply.code(400).send({
      code: 'validation-error',
      message: 'Название должно быть строкой от 1 до 100 символов, длительность — 15, 30, 45 или 60 минут',
    })
  }

  const updated = updateEventType(id, validated)
  return reply.code(200).send(updated)
})

// DELETE /api/event-types/:id — удаление Типа встречи (409, если есть активные Бронирования)
fastify.delete<{ Params: { id: string } }>('/api/event-types/:id', async (request, reply) => {
  const { id } = request.params

  if (!getEventTypeById(id)) {
    return reply.code(404).send({
      code: 'not-found',
      message: 'Тип встречи не найден',
    })
  }

  if (getBookingsByEventType(id).length > 0) {
    return reply.code(409).send({
      code: 'conflict',
      message: 'Нельзя удалить Тип встречи с активными бронированиями',
    })
  }

  deleteEventType(id)
  return reply.code(204).send()
})

// ─── Свободные слоты ──────────────────────────────────────────────────────────

// GET /api/slots?eventTypeId=&date= — свободные Слоты на день
fastify.get<{ Querystring: { eventTypeId?: string; date?: string } }>('/api/slots', async (request, reply) => {
  const { eventTypeId, date } = request.query

  if (!eventTypeId) {
    return reply.code(400).send({
      code: 'validation-error',
      message: 'Параметр eventTypeId обязателен',
    })
  }

  if (!date) {
    return reply.code(400).send({
      code: 'validation-error',
      message: 'Параметр date обязателен',
    })
  }

  const eventType = getEventTypeById(eventTypeId)
  if (!eventType) {
    return reply.code(404).send({
      code: 'not-found',
      message: 'Тип встречи не найден',
    })
  }

  const parsedDate = new Date(date)
  if (Number.isNaN(parsedDate.getTime())) {
    return reply.code(400).send({
      code: 'validation-error',
      message: 'Невалидный формат даты',
    })
  }

  // Проверка что дата в диапазоне окна записи (без учёта времени)
  // Используем UTC-компоненты для корректной работы в любых TZ
  const now = new Date()
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  
  const windowEnd = new Date(todayStart)
  windowEnd.setUTCDate(windowEnd.getUTCDate() + BOOKING_WINDOW_DAYS - 1)
  windowEnd.setUTCHours(23, 59, 59, 999)
  
  const dateStart = new Date(Date.UTC(parsedDate.getUTCFullYear(), parsedDate.getUTCMonth(), parsedDate.getUTCDate()))
  
  if (dateStart < todayStart || dateStart > windowEnd) {
    return reply.code(400).send({
      code: 'validation-error',
      message: 'Дата вне Окна записи (доступно сегодня и следующие 13 дней)',
    })
  }

  // Рабочие часы отстраиваем по UTC-компонентам дня запрошенной даты
  const { start: workingStart, end: workingEnd } = workingHoursForDay(parsedDate)

  const allSlots = generateSlots(workingStart, workingEnd, eventType.durationMinutes * 60 * 1000)
  // Занятость глобальная: Слоты, занятые бронями любого Типа встречи, не возвращаются
  // (specification.md, раздел 1.3: интервалы броней не пересекаются даже для разных Типов)
  const availableSlots = filterAvailableSlots(allSlots, getActiveBookings())

  // Для сегодняшнего дня фильтруем слоты: возвращаем только будущие (start >= сейчас)
  const isToday = dateStart.getTime() === todayStart.getTime()
  
  const futureSlots = isToday
    ? availableSlots.filter(slot => slot.start >= now)
    : availableSlots

  // Ответ: массив { start, end } в ISO 8601 UTC
  return futureSlots.map(slot => ({
    start: slot.start.toISOString(),
    end: slot.end.toISOString(),
  }))
})

// ─── Бронирования ─────────────────────────────────────────────────────────────

// POST /api/bookings — создание Бронирования Гостем, 201 + Токен отмены
fastify.post<{ Body: BookingBody }>('/api/bookings', async (request, reply) => {
  const { eventTypeId, guestName, topic, startsAt } = request.body ?? {}

  if (typeof eventTypeId !== 'string' || eventTypeId.trim() === '') {
    return reply.code(400).send({
      code: 'validation-error',
      message: 'Поле eventTypeId обязательно',
    })
  }

  const eventType = getEventTypeById(eventTypeId)
  if (!eventType) {
    return reply.code(404).send({
      code: 'not-found',
      message: 'Тип встречи не найден',
    })
  }

  if (!isValidGuestName(guestName)) {
    return reply.code(400).send({
      code: 'validation-error',
      message: 'Имя гостя должно быть строкой от 1 до 100 символов',
    })
  }

  const topicResult = parseBookingTopic(topic)
  if (!topicResult.valid) {
    return reply.code(400).send({
      code: 'validation-error',
      message: 'Тема разговора должна быть строкой не длиннее 200 символов',
    })
  }
  const normalizedTopic = topicResult.topic

  if (typeof startsAt !== 'string' || startsAt.trim() === '') {
    return reply.code(400).send({
      code: 'validation-error',
      message: 'Поле startsAt обязательно (ISO 8601, UTC)',
    })
  }

  const startsDate = new Date(startsAt)
  if (Number.isNaN(startsDate.getTime())) {
    return reply.code(400).send({
      code: 'validation-error',
      message: 'Невалидный формат даты startsAt',
    })
  }

  if (!isValidBookingWindow(startsDate, BOOKING_WINDOW_DAYS)) {
    return reply.code(400).send({
      code: 'validation-error',
      message: 'Дата вне Окна записи (доступно сегодня и следующие 13 дней)',
    })
  }

  // Сетка Слотов дня: рабочие часы и шаг = длительность Типа встречи
  const { start: workingStart, end: workingEnd } = workingHoursForDay(startsDate)
  const allSlots = generateSlots(workingStart, workingEnd, eventType.durationMinutes * 60 * 1000)
  const startsTime = startsDate.getTime()

  // startsAt должен совпадать с одним из Слотов (рабочие часы + сетка длительности)
  const isGridSlot = allSlots.some(slot => slot.start.getTime() === startsTime)
  if (!isGridSlot) {
    return reply.code(400).send({
      code: 'validation-error',
      message: 'startsAt должен совпадать с одним из Слотов: рабочие часы 09:00–18:00 UTC и шаг, равный длительности встречи',
    })
  }

  // Проверка занятости — синхронная (event loop Node.js): отменённые Бронирования
  // не учитываются, гонка двух запросов разрешается последовательной обработкой.
  // Занятость глобальная: интервалы броней не пересекаются даже для разных Типов
  // встречи (specification.md, раздел 1.3). Полуоткрытые интервалы [start, end):
  // касание не считается пересечением (раздел 3.2)
  const endsTime = startsTime + eventType.durationMinutes * 60 * 1000
  const isOccupied = getActiveBookings().some(
    b => startsTime < b.endsAt.getTime() && b.startsAt.getTime() < endsTime,
  )
  if (isOccupied) {
    return reply.code(409).send({
      code: 'slot-conflict',
      message: 'Этот Слот только что заняли, выберите другой',
    })
  }

  const booking: Booking = {
    id: randomUUID(),
    eventTypeId: eventType.id,
    guestName: guestName.trim(),
    ...(normalizedTopic !== undefined ? { topic: normalizedTopic } : {}),
    startsAt: startsDate,
    endsAt: new Date(startsTime + eventType.durationMinutes * 60 * 1000),
    cancelToken: randomUUID(),
    cancelled: false,
    createdAt: new Date(),
  }
  addBooking(booking)

  // Токен отмены возвращается только при создании
  return reply.code(201).send({
    id: booking.id,
    eventTypeId: booking.eventTypeId,
    eventTypeName: eventType.name,
    guestName: booking.guestName,
    ...(booking.topic !== undefined ? { topic: booking.topic } : {}),
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    cancelToken: booking.cancelToken,
    cancelled: booking.cancelled,
    createdAt: booking.createdAt.toISOString(),
  })
})

// ─── Бронирования Владельца ───────────────────────────────────────────────────

// GET /api/bookings — предстоящие Бронирования, отсортированные по времени начала.
// Фильтры: eventTypeId? — по Типу встречи; from? — нижняя граница периода (UTC, по умолчанию сейчас).
fastify.get<{ Querystring: { eventTypeId?: string; from?: string } }>('/api/bookings', async (request, reply) => {
  const { eventTypeId, from } = request.query

  if (eventTypeId !== undefined && !getEventTypeById(eventTypeId)) {
    return reply.code(404).send({
      code: 'not-found',
      message: 'Тип встречи не найден',
    })
  }

  let fromTime: Date
  if (from !== undefined) {
    fromTime = new Date(from)
    if (Number.isNaN(fromTime.getTime())) {
      return reply.code(400).send({
        code: 'validation-error',
        message: 'Невалидный формат параметра from (ожидается ISO 8601, UTC)',
      })
    }
  } else {
    // По умолчанию — нижняя граница «сейчас»: показываем только предстоящие Бронирования
    fromTime = new Date()
  }

  const upcoming = getAllBookings()
    .filter(b => !b.cancelled)
    .filter(b => b.startsAt.getTime() >= fromTime.getTime())
    .filter(b => eventTypeId === undefined || b.eventTypeId === eventTypeId)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())

  // Токен отмены намеренно не включаем: он возвращается только при создании
  return upcoming.map(b => ({
    id: b.id,
    eventTypeId: b.eventTypeId,
    eventTypeName: getEventTypeById(b.eventTypeId)?.name ?? '',
    guestName: b.guestName,
    ...(b.topic !== undefined ? { topic: b.topic } : {}),
    startsAt: b.startsAt.toISOString(),
    endsAt: b.endsAt.toISOString(),
    cancelled: b.cancelled,
    createdAt: b.createdAt.toISOString(),
  }))
})

// Отмена Бронирования: Гость отменяет по Токену отмены, Владелец — по id Бронирования.
// Оба идентификатора — UUID v4, поэтому маршрут один: сначала ищем по Токену, затем по id.
// Отменённое Бронирование освобождает Слот (фильтр !cancelled в занятости и в списке).
fastify.delete<{ Params: { id: string } }>('/api/bookings/:id', async (request, reply) => {
  const { id } = request.params

  if (!isValidUUID(id)) {
    return reply.code(400).send({
      code: 'validation-error',
      message: 'Невалидный формат идентификатора (ожидается UUID v4: Токен отмены или id Бронирования)',
    })
  }

  const booking = getBookingByCancelToken(id) ?? getBookingById(id)

  // Повторная отмена и несуществующий идентификатор — 404
  if (!booking || booking.cancelled) {
    return reply.code(404).send({
      code: 'not-found',
      message: 'Бронирование не найдено или уже отменено',
    })
  }

  updateBooking(booking.id, { cancelled: true })
  return reply.code(204).send()
})

// Запуск сервера только при прямом запуске файла (не при импорте в тестах).
if (import.meta.main) {
  const start = async () => {
    try {
      const port = Number(process.env.PORT ?? 3000)
      await fastify.listen({ port, host: '0.0.0.0' })
      console.log(`🚀 Backend сервер запущен на http://localhost:${port}`)
    } catch (err) {
      fastify.log.error(err)
      process.exit(1)
    }
  }

  start()
}

export { fastify }
