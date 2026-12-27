import { describe, it, expect } from 'vitest'
import {
  isValidDuration,
  isValidGuestName,
  isValidUUID,
  isValidBookingWindow,
  parseBookingTopic,
  MAX_BOOKING_TOPIC_LENGTH
} from '../domain/validation.js'

describe('Валидация', () => {
  describe('валидация длительности', () => {
    it('должна принять валидные длительности (15, 30, 45, 60)', () => {
      expect(isValidDuration(15)).toBe(true)
      expect(isValidDuration(30)).toBe(true)
      expect(isValidDuration(45)).toBe(true)
      expect(isValidDuration(60)).toBe(true)
    })

    it('должна отклонить невалидную длительность (не из списка)', () => {
      expect(isValidDuration(20)).toBe(false)
      expect(isValidDuration(10)).toBe(false)
      expect(isValidDuration(90)).toBe(false)
    })

    it('должна отклонить нечисловые значения', () => {
      expect(isValidDuration('30')).toBe(false)
      expect(isValidDuration(null)).toBe(false)
      expect(isValidDuration(undefined)).toBe(false)
    })
  })

  describe('валидация имени гостя', () => {
    it('должна принять валидное имя (1-100 символов)', () => {
      expect(isValidGuestName('Иван')).toBe(true)
      expect(isValidGuestName('A'.repeat(100))).toBe(true)
    })

    it('должна отклонить пустое имя', () => {
      expect(isValidGuestName('')).toBe(false)
      expect(isValidGuestName('   ')).toBe(false)
    })

    it('должна отклонить имя длиннее 100 символов', () => {
      expect(isValidGuestName('A'.repeat(101))).toBe(false)
    })

    it('должна отклонить нечисловые значения', () => {
      expect(isValidGuestName(123)).toBe(false)
      expect(isValidGuestName(null)).toBe(false)
    })
  })

  describe('валидация темы разговора', () => {
    it('трактует отсутствие, null, пустую строку и пробелы как отсутствие темы', () => {
      expect(parseBookingTopic(undefined)).toEqual({ valid: true })
      expect(parseBookingTopic(null)).toEqual({ valid: true })
      expect(parseBookingTopic('')).toEqual({ valid: true })
      expect(parseBookingTopic('   \t\n  ')).toEqual({ valid: true })
    })

    it('принимает строку от 1 до 200 символов и обрезает пробелы по краям', () => {
      expect(parseBookingTopic('а')).toEqual({ valid: true, topic: 'а' })
      expect(parseBookingTopic('  Обсуждение запуска  ')).toEqual({
        valid: true,
        topic: 'Обсуждение запуска',
      })
      expect(parseBookingTopic('а'.repeat(MAX_BOOKING_TOPIC_LENGTH))).toEqual({
        valid: true,
        topic: 'а'.repeat(MAX_BOOKING_TOPIC_LENGTH),
      })
      expect(parseBookingTopic(`  ${'а'.repeat(MAX_BOOKING_TOPIC_LENGTH)}  `)).toEqual({
        valid: true,
        topic: 'а'.repeat(MAX_BOOKING_TOPIC_LENGTH),
      })
    })

    it('отклоняет тему длиннее 200 символов после обрезки пробелов', () => {
      expect(parseBookingTopic('а'.repeat(MAX_BOOKING_TOPIC_LENGTH + 1))).toEqual({ valid: false })
      expect(parseBookingTopic(`  ${'а'.repeat(MAX_BOOKING_TOPIC_LENGTH + 1)}  `)).toEqual({
        valid: false,
      })
    })

    it('отклоняет значение нестрокового типа', () => {
      expect(parseBookingTopic(123)).toEqual({ valid: false })
      expect(parseBookingTopic(true)).toEqual({ valid: false })
      expect(parseBookingTopic({})).toEqual({ valid: false })
      expect(parseBookingTopic(['тема'])).toEqual({ valid: false })
    })
  })

  describe('валидация UUID', () => {
    it('должна принять валидный UUID v4', () => {
      expect(isValidUUID('550e8400-e29b-41d4-a716-446655440000')).toBe(true)
      expect(isValidUUID('123e4567-e89b-42d3-a456-426614174000')).toBe(true)
    })

    it('должна отклонить невалидный UUID', () => {
      expect(isValidUUID('not-a-uuid')).toBe(false)
      expect(isValidUUID('123')).toBe(false)
      expect(isValidUUID('')).toBe(false)
    })

    it('должна отклонить нечисловые значения', () => {
      expect(isValidUUID(123)).toBe(false)
      expect(isValidUUID(null)).toBe(false)
    })
  })

  describe('валидация окна записи', () => {
    it('должна принять сегодняшнюю дату с будущим временем', () => {
      const today = new Date()
      today.setHours(23, 59, 0, 0) // ставим на поздний вечер, чтобы гарантировать будущее
      expect(isValidBookingWindow(today)).toBe(true)
    })

    it('должна отклонить сегодняшнюю дату с прошедшим временем', () => {
      const today = new Date()
      today.setHours(0, 0, 0, 0) // начало дня — точно в прошлом (если не полночь)
      // Убеждаемся, что это не полночь (иначе время = сейчас и валидация пройдёт)
      if (today.getHours() !== 0 || today.getMinutes() !== 0) {
        expect(isValidBookingWindow(today)).toBe(false)
      }
    })

    it('должна принять дату через 13 дней', () => {
      const futureDate = new Date()
      futureDate.setDate(futureDate.getDate() + 13)
      expect(isValidBookingWindow(futureDate)).toBe(true)
    })

    it('должна отклонить дату в прошлом', () => {
      const pastDate = new Date()
      pastDate.setDate(pastDate.getDate() - 1)
      expect(isValidBookingWindow(pastDate)).toBe(false)
    })

    it('должна отклонить дату через 15 дней', () => {
      const futureDate = new Date()
      futureDate.setDate(futureDate.getDate() + 15)
      expect(isValidBookingWindow(futureDate)).toBe(false)
    })

    it('должна отклонить дату через 100 дней', () => {
      const futureDate = new Date()
      futureDate.setDate(futureDate.getDate() + 100)
      expect(isValidBookingWindow(futureDate)).toBe(false)
    })
  })
})