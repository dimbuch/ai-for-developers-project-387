import { randomUUID } from 'node:crypto'
import type { DurationMinutes } from '../domain/types.js'

export interface EventType {
  id: string
  name: string
  description?: string
  durationMinutes: DurationMinutes
}

const eventTypes: Map<string, EventType> = new Map()

export function getAllEventTypes(): EventType[] {
  return Array.from(eventTypes.values())
}

export function getEventTypeById(id: string): EventType | undefined {
  return eventTypes.get(id)
}

export function createEventType(data: { name: string; description?: string; durationMinutes: DurationMinutes }): EventType {
  const id = randomUUID()
  const eventType: EventType = {
    id,
    name: data.name,
    description: data.description,
    durationMinutes: data.durationMinutes,
  }
  eventTypes.set(id, eventType)
  return eventType
}

export function updateEventType(id: string, data: { name: string; description?: string; durationMinutes: DurationMinutes }): EventType | undefined {
  const existing = eventTypes.get(id)
  if (!existing) return undefined

  const updated: EventType = { id, ...data }
  eventTypes.set(id, updated)
  return updated
}

export function deleteEventType(id: string): boolean {
  return eventTypes.delete(id)
}

export function clearEventTypes(): void {
  eventTypes.clear()
}
