/**
 * Типы домена для календаря бронирования
 * Чистые типы без зависимостей от Fastify
 */

/** Длительность встречи в минутах (15, 30, 45 или 60) */
export type DurationMinutes = 15 | 30 | 45 | 60

/** Интервал времени */
export interface Interval {
  start: Date
  end: Date
}

/** Слот - интервал времени для бронирования */
export type Slot = Interval

/** Бронирование */
export interface Booking {
  id: string
  eventTypeId: string
  guestName: string
  topic?: string
  startsAt: Date
  endsAt: Date
  cancelToken: string
  cancelled: boolean
  createdAt: Date
}

/** Часы работы */
export interface WorkingHours {
  start: Date
  end: Date
  timezone: string
}

/** Окно записи (дата для бронирования) */
export interface BookingWindow {
  date: Date
}

/** Константы домена */
export const OWNER_ID = 'owner-001'

/** Часы работы по умолчанию: 09:00-18:00 в TZ сервера */
export const DEFAULT_WORKING_HOURS: WorkingHours = {
  start: new Date('2024-01-01T09:00:00'),
  end: new Date('2024-01-01T18:00:00'),
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
}

/** Окно записи: 14 дней (сегодня + 13 следующих дней) */
export const BOOKING_WINDOW_DAYS = 14