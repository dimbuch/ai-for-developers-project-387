/**
 * Проверка пересечений интервалов
 */

import type { Interval } from './types.js'

/**
 * Проверка пересечения двух интервалов
 * Интервалы считаются пересекающимися, если они реально пересекаются,
 * но НЕ считаются пересекающимися при касании (один заканчивается, когда другой начинается)
 * 
 * Формула: a.start < b.end && b.start < a.end
 */
export function intervalsOverlap(a: Interval, b: Interval): boolean {
  return a.start.getTime() < b.end.getTime() && b.start.getTime() < a.end.getTime()
}