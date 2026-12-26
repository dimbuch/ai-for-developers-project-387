import { describe, it, expect } from 'vitest'
import { intervalsOverlap } from '../domain/overlap.js'

describe('Проверка пересечений интервалов', () => {
  it('должен определить пересечение для [10:00, 11:00) и [10:30, 11:30)', () => {
    const a = { start: new Date('2024-01-01T10:00:00Z'), end: new Date('2024-01-01T11:00:00Z') }
    const b = { start: new Date('2024-01-01T10:30:00Z'), end: new Date('2024-01-01T11:30:00Z') }

    expect(intervalsOverlap(a, b)).toBe(true)
  })

  it('НЕ должен определить пересечение для касания [10:00, 11:00) и [11:00, 12:00)', () => {
    const a = { start: new Date('2024-01-01T10:00:00Z'), end: new Date('2024-01-01T11:00:00Z') }
    const b = { start: new Date('2024-01-01T11:00:00Z'), end: new Date('2024-01-01T12:00:00Z') }

    expect(intervalsOverlap(a, b)).toBe(false)
  })

  it('должен определить полное вхождение [10:00, 12:00) и [10:30, 11:00)', () => {
    const a = { start: new Date('2024-01-01T10:00:00Z'), end: new Date('2024-01-01T12:00:00Z') }
    const b = { start: new Date('2024-01-01T10:30:00Z'), end: new Date('2024-01-01T11:00:00Z') }

    expect(intervalsOverlap(a, b)).toBe(true)
  })

  it('НЕ должен определить пересечение для непересекающихся интервалов [09:00, 10:00) и [11:00, 12:00)', () => {
    const a = { start: new Date('2024-01-01T09:00:00Z'), end: new Date('2024-01-01T10:00:00Z') }
    const b = { start: new Date('2024-01-01T11:00:00Z'), end: new Date('2024-01-01T12:00:00Z') }

    expect(intervalsOverlap(a, b)).toBe(false)
  })

  it('симметричность: порядок аргументов не влияет на результат', () => {
    const a = { start: new Date('2024-01-01T10:00:00Z'), end: new Date('2024-01-01T11:00:00Z') }
    const b = { start: new Date('2024-01-01T10:30:00Z'), end: new Date('2024-01-01T11:30:00Z') }

    expect(intervalsOverlap(a, b)).toBe(intervalsOverlap(b, a))
  })

  it('идентичные интервалы пересекаются', () => {
    const a = { start: new Date('2024-01-01T10:00:00Z'), end: new Date('2024-01-01T11:00:00Z') }
    const b = { start: new Date('2024-01-01T10:00:00Z'), end: new Date('2024-01-01T11:00:00Z') }

    expect(intervalsOverlap(a, b)).toBe(true)
  })

  it('касание слева: [10:00, 11:00) и [09:00, 10:00) не пересекаются', () => {
    const a = { start: new Date('2024-01-01T10:00:00Z'), end: new Date('2024-01-01T11:00:00Z') }
    const b = { start: new Date('2024-01-01T09:00:00Z'), end: new Date('2024-01-01T10:00:00Z') }

    expect(intervalsOverlap(a, b)).toBe(false)
  })
})