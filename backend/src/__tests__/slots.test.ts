import { describe, it, expect } from 'vitest'
import { generateSlots } from '../domain/slots.js'

describe('Генерация слотов', () => {
  it('должен генерировать 18 слотов для 09:00-18:00 при длительности 30 минут', () => {
    const start = new Date('2024-01-01T09:00:00Z')
    const end = new Date('2024-01-01T18:00:00Z')
    const durationMs = 30 * 60 * 1000

    const slots = generateSlots(start, end, durationMs)

    expect(slots).toHaveLength(18)
    expect(slots[0].start).toEqual(new Date('2024-01-01T09:00:00Z'))
    expect(slots[0].end).toEqual(new Date('2024-01-01T09:30:00Z'))
    expect(slots[17].start).toEqual(new Date('2024-01-01T17:30:00Z'))
    expect(slots[17].end).toEqual(new Date('2024-01-01T18:00:00Z'))
  })

  it('должен генерировать 9 слотов для 09:00-18:00 при длительности 60 минут', () => {
    const start = new Date('2024-01-01T09:00:00Z')
    const end = new Date('2024-01-01T18:00:00Z')
    const durationMs = 60 * 60 * 1000

    const slots = generateSlots(start, end, durationMs)

    expect(slots).toHaveLength(9)
  })

  it('должен возвращать пустой массив при невалидном интервале (start >= end)', () => {
    const start = new Date('2024-01-01T18:00:00Z')
    const end = new Date('2024-01-01T09:00:00Z')
    const durationMs = 30 * 60 * 1000

    const slots = generateSlots(start, end, durationMs)

    expect(slots).toHaveLength(0)
  })

  it('должен возвращать слоты при длительности, превышающей длительность каждого слота', () => {
    const start = new Date('2024-01-01T09:00:00Z')
    const end = new Date('2024-01-01T18:00:00Z')
    const durationMs = 120 * 60 * 1000 // 120 минут; 9-часовой день даёт 4 полных слота

    const slots = generateSlots(start, end, durationMs)

    expect(slots).toHaveLength(4) // [09:00,11:00), [11:00,13:00), [13:00,15:00), [15:00,17:00)
  })

  it('должен возвращать пустой массив, если длительность больше всего рабочего дня', () => {
    const start = new Date('2024-01-01T09:00:00Z')
    const end = new Date('2024-01-01T18:00:00Z')
    const durationMs = 10 * 60 * 60 * 1000 // 10 часов > 9 часов рабочего дня

    const slots = generateSlots(start, end, durationMs)

    expect(slots).toHaveLength(0)
  })

  it('должен корректно обрабатывать граничный случай: бронь до 18:00', () => {
    const start = new Date('2024-01-01T09:00:00Z')
    const end = new Date('2024-01-01T18:00:00Z')
    const durationMs = 30 * 60 * 1000

    const slots = generateSlots(start, end, durationMs)

    // Последний слот должен заканчиваться ровно в 18:00
    const lastSlot = slots[slots.length - 1]
    expect(lastSlot.end).toEqual(new Date('2024-01-01T18:00:00Z'))
  })

  it('должен генерировать слоты для 15-минутной длительности', () => {
    const start = new Date('2024-01-01T09:00:00Z')
    const end = new Date('2024-01-01T10:00:00Z')
    const durationMs = 15 * 60 * 1000

    const slots = generateSlots(start, end, durationMs)

    expect(slots).toHaveLength(4) // [09:00,09:15), [09:15,09:30), [09:30,09:45), [09:45,10:00)
  })

  it('должен генерировать слоты для 45-минутной длительности', () => {
    const start = new Date('2024-01-01T09:00:00Z')
    const end = new Date('2024-01-01T12:00:00Z')
    const durationMs = 45 * 60 * 1000

    const slots = generateSlots(start, end, durationMs)

    expect(slots).toHaveLength(4) // [09:00,09:45), [09:45,10:30), [10:30,11:15), [11:15,12:00)
  })
})