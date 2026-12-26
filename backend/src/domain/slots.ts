/**
 * Генерация слотов по рабочим часам и длительности
 */

import type { Slot } from './types.js'

/**
 * Генерация слотов по рабочим часам и длительности
 * 
 * Алгоритм из раздела 3.1 specification.md:
 * - Интервалы [start, start+duration), [start+duration, start+2*duration), ...
 * - Пока слот не выходит за границы рабочего дня
 */
export function generateSlots(start: Date, end: Date, durationMs: number): Slot[] {
  const slots: Slot[] = []
  let currentStart = start.getTime()
  const endMs = end.getTime()

  while (currentStart + durationMs <= endMs) {
    slots.push({
      start: new Date(currentStart),
      end: new Date(currentStart + durationMs)
    })
    currentStart += durationMs
  }

  return slots
}