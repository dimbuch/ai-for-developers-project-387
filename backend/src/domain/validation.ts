/**
 * Валидация для доменных объектов
 */

import type { DurationMinutes } from './types.js'

/** Валидация длительности встречи */
export function isValidDuration(duration: unknown): duration is DurationMinutes {
  return duration === 15 || duration === 30 || duration === 45 || duration === 60
}

/** Валидация имени гостя */
export function isValidGuestName(name: unknown): name is string {
  if (typeof name !== 'string') return false
  const trimmed = name.trim()
  return trimmed.length >= 1 && trimmed.length <= 100
}

export const MAX_BOOKING_TOPIC_LENGTH = 200

export type BookingTopicResult =
  | { valid: true; topic?: string }
  | { valid: false }

/**
 * Разбор и валидация необязательной Темы разговора:
 * отсутствие поля, null, пустая строка или строка из пробелов — тема не задана;
 * строка обрезается по краям и должна быть не длиннее 200 символов;
 * значение другого типа — ошибка валидации.
 */
export function parseBookingTopic(topic: unknown): BookingTopicResult {
  if (topic === undefined || topic === null) return { valid: true }
  if (typeof topic !== 'string') return { valid: false }

  const trimmed = topic.trim()
  if (trimmed.length === 0) return { valid: true }
  if (trimmed.length > MAX_BOOKING_TOPIC_LENGTH) return { valid: false }

  return { valid: true, topic: trimmed }
}

/** Валидация UUID */
export function isValidUUID(id: unknown): id is string {
  if (typeof id !== 'string') return false
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  return uuidRegex.test(id)
}

/** Валидация даты в окне записи (сегодня + 13 следующих дней) */
export function isValidBookingWindow(date: Date, windowDays: number = 14): boolean {
  const now = new Date()
  
  // Начало сегодняшнего дня (00:00:00.000)
  const todayStart = new Date(now)
  todayStart.setHours(0, 0, 0, 0)
  
  // Конец последнего дня в окне записи (23:59:59.999)
  const windowEnd = new Date(todayStart)
  windowEnd.setDate(windowEnd.getDate() + windowDays - 1)
  windowEnd.setHours(23, 59, 59, 999)
  
  const dateToCheck = new Date(date)
  
  // Если проверяемая дата — сегодняшний день, проверяем что время >= сейчас
  const dateStart = new Date(dateToCheck)
  dateStart.setHours(0, 0, 0, 0)
  
  if (dateStart.getTime() === todayStart.getTime()) {
    // Сегодняшний день: время должно быть >= текущего момента
    return dateToCheck >= now
  }
  
  // Для других дней: проверяем что дата в диапазоне [сегодня, конец окна]
  return dateToCheck >= todayStart && dateToCheck <= windowEnd
}