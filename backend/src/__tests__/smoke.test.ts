import { describe, it, expect } from 'vitest'
import { fastify } from '../server.js'

describe('Health Check', () => {
  it('should return ok status', async () => {
    const response = await fastify.inject({
      method: 'GET',
      url: '/health'
    })

    expect(response.statusCode).toBe(200)
    
    const body = JSON.parse(response.body)
    expect(body).toHaveProperty('status', 'ok')
    expect(body).toHaveProperty('timestamp')
  })
})