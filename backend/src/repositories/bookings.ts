import type { Booking } from '../domain/types.js'

const bookings: Map<string, Booking> = new Map()

export function getAllBookings(): Booking[] {
  return Array.from(bookings.values())
}

export function getBookingsByEventType(eventTypeId: string): Booking[] {
  return Array.from(bookings.values()).filter(b => b.eventTypeId === eventTypeId && !b.cancelled)
}

/** Все не отменённые Бронирования — для глобальной проверки занятости (specification.md, раздел 1.3) */
export function getActiveBookings(): Booking[] {
  return Array.from(bookings.values()).filter(b => !b.cancelled)
}

export function addBooking(booking: Booking): void {
  bookings.set(booking.id, booking)
}

export function getBookingById(id: string): Booking | undefined {
  return bookings.get(id)
}

export function getBookingByCancelToken(cancelToken: string): Booking | undefined {
  return Array.from(bookings.values()).find(b => b.cancelToken === cancelToken)
}

export function updateBooking(id: string, updates: Partial<Booking>): void {
  const booking = bookings.get(id)
  if (booking) {
    bookings.set(id, { ...booking, ...updates })
  }
}

export function clearBookings(): void {
  bookings.clear()
}
