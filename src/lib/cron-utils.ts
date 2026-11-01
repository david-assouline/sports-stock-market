/**
 * CRON UTILITIES
 *
 * Shared utilities for cron job routes
 */

import { timingSafeEqual } from 'node:crypto'
import { type NextRequest, NextResponse } from 'next/server'

// ============================================================================
// AUTHENTICATION
// ============================================================================

/**
 * Validate that the request is authorized with the correct CRON_SECRET
 * Used by Vercel Cron to authenticate scheduled job requests
 */
export function isValidCronRequest(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization')

  // Vercel Cron sends: Authorization: Bearer <CRON_SECRET>
  if (!authHeader) {
    console.error('[CRON] No authorization header found')
    return false
  }

  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret) {
    console.error('[CRON] CRON_SECRET environment variable not set')
    return false
  }

  const expectedAuth = `Bearer ${cronSecret}`

  // Constant-time, so response timing can't be used to guess the secret.
  if (
    Buffer.byteLength(authHeader) !== Buffer.byteLength(expectedAuth) ||
    !timingSafeEqual(Buffer.from(authHeader), Buffer.from(expectedAuth))
  ) {
    console.error('[CRON] Invalid authorization token')
    return false
  }

  return true
}

// ============================================================================
// ERROR HANDLING
// ============================================================================

/**
 * Create a standardized error response for cron jobs
 */
export function createErrorResponse(
  error: unknown,
  startTime: number
): NextResponse {
  const duration = Date.now() - startTime
  console.error('[CRON] Fatal error after', duration, 'ms:', error)

  return NextResponse.json(
    {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      duration: `${duration}ms`,
      timestamp: new Date().toISOString(),
    },
    { status: 500 }
  )
}

// ============================================================================
// UTILITIES
// ============================================================================

/**
 * Calculate duration in milliseconds and format as string
 */
export function formatDuration(startTime: number): string {
  return `${Date.now() - startTime}ms`
}
