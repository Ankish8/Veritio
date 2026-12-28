/**
 * Shared Redis client singleton for Motia backend.
 * Used by rate limiting, caching, and BullMQ event processing.
 */

import Redis from 'ioredis'

let redisClient: Redis | null = null

/**
 * Get or create the shared Redis client instance.
 * Connection is lazy - only connects when first needed.
 */
export function getRedisClient(): Redis {
  if (!redisClient) {
    // Prefer REDIS_URL (includes auth), fallback to individual vars
    const redisUrl = process.env.REDIS_URL

    const connectionConfig = redisUrl
      ? redisUrl // Use full URL which includes password
      : {
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT || '6379', 10),
          password: process.env.REDIS_PASSWORD, // Required for Railway
        }

    const MAX_RETRY_ATTEMPTS = 20

    redisClient = new Redis(connectionConfig as any, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy(times) {
        // In Next.js this process is the whole website, so a Redis outage must
        // never end it: keep retrying. The iii backend relies on exiting, so
        // that its container is restarted.
        //
        // NEXT_RUNTIME is only defined in Next.js. Keep it written out as
        // `process.env.NEXT_RUNTIME`: the build replaces that exact text, and
        // the standalone server (`node server.js`) has no such variable at runtime.
        if (times > MAX_RETRY_ATTEMPTS && !process.env.NEXT_RUNTIME) {
          console.error(`[Redis] Max retry attempts (${MAX_RETRY_ATTEMPTS}) exhausted. Exiting process for restart.`)
          process.exit(1)
        }
        const delay = Math.min(times * 50, 2000)
        return delay
      },
      reconnectOnError(err) {
        const targetErrors = ['READONLY', 'ECONNREFUSED', 'ETIMEDOUT']
        if (targetErrors.some((target) => err.message.includes(target))) {
          return true // Reconnect on these errors
        }
        return false
      },
    })

    // Handle connection events
    redisClient.on('error', (err) => {
      console.error('[Redis] Connection error:', err.message)
    })

    if (process.env.NODE_ENV === 'production' && !process.env.REDIS_URL && !process.env.REDIS_PASSWORD) {
      console.warn('[Redis] WARNING: No Redis authentication configured in production')
    }
  }

  return redisClient
}

/**
 * Close the Redis connection gracefully.
 * Call this during application shutdown.
 */
export async function closeRedisClient(): Promise<void> {
  if (redisClient) {
    await redisClient.quit()
    redisClient = null
  }
}

/**
 * Check if Redis is connected and ready.
 */
export function isRedisConnected(): boolean {
  return redisClient?.status === 'ready'
}
