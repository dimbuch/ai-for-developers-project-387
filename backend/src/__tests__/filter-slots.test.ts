import { describe, it, expect } from 'vitest'
import { filterAvailableSlots } from '../domain/filter-slots.js'
import type { Slot, Booking } from '../domain/types.js'

function makeSlot(startHour: number, startMinute: number, durationMinutes: number): Slot {
  const start = new Date(Date.UTC(2024, 0, 1, startHour, startMinute))
  return {
    start,
    end: new Date(start.getTime() + durationMinutes * 60 * 1000)
  }
}

function makeBooking(
  startHour: number,
  startMinute: number,
  durationMinutes: number,
  cancelled: boolean = false
): Booking {
  const startsAt = new Date(Date.UTC(2024, 0, 1, startHour, startMinute))
  const endsAt = new Date(startsAt.getTime() + durationMinutes * 60 * 1000)
  return {
    id: `booking-${startHour}-${startMinute}`,
    eventTypeId: 'event-type-1',
    guestName: 'Test Guest',
    startsAt,
    endsAt,
    cancelToken: `token-${startHour}-${startMinute}`,
    cancelled,
    createdAt: new Date()
  }
}

describe('Фильтрация доступных слотов', () => {
  it('должен вернуть 2 доступных слота из 3 при одном занятом', () => {
    const slots = [
      makeSlot(10, 0, 30),
      makeSlot(10, 30, 30),
      makeSlot(11, 0, 30)
    ]
    const bookings = [makeBooking(10, 0, 30)] // [10:00, 10:30)

    const available = filterAvailableSlots(slots, bookings)

    expect(available).toHaveLength(2)
    expect(available).toContainEqual(makeSlot(10, 30, 30))
    expect(available).toContainEqual(makeSlot(11, 0, 30))
  })

  it('должен вернуть пустой массив при всех занятых слотах', () => {
    const slots = [
      makeSlot(10, 0, 30),
      makeSlot(10, 30, 30),
      makeSlot(11, 0, 30)
    ]
    const bookings = [
      makeBooking(10, 0, 30),
      makeBooking(10, 30, 30),
      makeBooking(11, 0, 30)
    ]

    const available = filterAvailableSlots(slots, bookings)

    expect(available).toHaveLength(0)
  })

  it('не должен фильтровать слоты при некорректном пересечении: бронь [10:15, 10:45), слоты 30 мин', () => {
    const slots = [
      makeSlot(10, 0, 30),
      makeSlot(10, 30, 30)
    ]
    const bookings = [makeBooking(10, 15, 30)] // [10:15, 10:45)

    const available = filterAvailableSlots(slots, bookings)

    // Оба слота должны быть отфильтрованы, так как бронь пересекается с обоими
    expect(available).toHaveLength(0)
  })

  it('должен вернуть все слоты при отсутствии бронирований', () => {
    const slots = [
      makeSlot(10, 0, 30),
      makeSlot(10, 30, 30),
      makeSlot(11, 0, 30)
    ]
    const bookings: Booking[] = []

    const available = filterAvailableSlots(slots, bookings)

    expect(available).toHaveLength(3)
  })

  it('должен игнорировать отменённые бронирования', () => {
    const slots = [
      makeSlot(10, 0, 30),
      makeSlot(10, 30, 30)
    ]
    const bookings = [
      makeBooking(10, 0, 30, true), // отменённое бронирование
      makeBooking(10, 30, 30, false) // активное бронирование
    ]

    const available = filterAvailableSlots(slots, bookings)

    // Отменённое бронирование не должно занимать слот
    expect(available).toHaveLength(1)
    expect(available).toContainEqual(makeSlot(10, 0, 30))
  })

  it('граничный случай: бронь [17:00, 18:00) блокирует слоты [17:00, 17:30) и [17:30, 18:00)', () => {
    const slots = [
      makeSlot(17, 0, 30),
      makeSlot(17, 30, 30)
    ]
    const bookings = [makeBooking(17, 0, 60)] // [17:00, 18:00)

    const available = filterAvailableSlots(slots, bookings)

    expect(available).toHaveLength(0)
  })

  it('граничный случай: бронь [09:00, 10:00) блокирует слоты [09:00, 09:30) и [09:30, 10:00)', () => {
    const slots = [
      makeSlot(9, 0, 30),
      makeSlot(9, 30, 30)
    ]
    const bookings = [makeBooking(9, 0, 60)] // [09:00, 10:00)

    const available = filterAvailableSlots(slots, bookings)

    expect(available).toHaveLength(0)
  })

  it('слот [10:00, 10:30) не блокируется бронью [10:30, 11:00)', () => {
    const slots = [makeSlot(10, 0, 30)]
    const bookings = [makeBooking(10, 30, 30)] // [10:30, 11:00)

    const available = filterAvailableSlots(slots, bookings)

    expect(available).toHaveLength(1)
  })
})