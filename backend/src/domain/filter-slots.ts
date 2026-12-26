/**
 * Фильтрация слотов по бронированиям
 */

import type { Slot, Booking } from './types.js'

/**
 * Фильтрация доступных слотов с учётом бронирований
 * 
 * Алгоритм из раздела 3.3 specification.md:
 * - Слот недоступен, если пересекается с любым бронированием
 * - Отменённые бронирования НЕ занимают слот
 */
export function filterAvailableSlots(slots: Slot[], bookings: Booking[]): Slot[] {
  return slots.filter(slot => {
    return !bookings.some(booking => {
      // Пропускаем отменённые бронирования
      if (booking.cancelled) return false
      
      // Проверяем пересечение: slot.start < booking.end && booking.start < slot.end
      return slot.start.getTime() < booking.endsAt.getTime() &&
             booking.startsAt.getTime() < slot.end.getTime()
    })
  })
}