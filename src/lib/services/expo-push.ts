/**
 * EXPO PUSH SENDER
 *
 * Thin client for the Expo push service (no SDK dependency): sends messages
 * in batches of 100 and fetches delivery receipts in batches of 1000.
 * https://docs.expo.dev/push-notifications/sending-notifications/
 *
 * Tickets and receipts that report DeviceNotRegistered mean the app was
 * uninstalled or notifications were turned off; callers delete that token.
 * EXPO_ACCESS_TOKEN is sent when set (only needed if enhanced push security
 * is enabled for the Expo project).
 */

import { z } from 'zod'

export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send'
export const EXPO_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts'
export const EXPO_SEND_BATCH = 100
export const EXPO_RECEIPT_BATCH = 1000

export interface ExpoMessage {
  to: string
  body: string
  title?: string
  sound?: 'default' | null
  data?: Record<string, unknown>
}

export interface PushTicket {
  token: string
  status: 'ok' | 'error'
  id?: string
  /** Expo's details.error code, e.g. DeviceNotRegistered, or RequestFailed. */
  error?: string
}

export interface PushReceipt {
  status: 'ok' | 'error'
  error?: string
}

export interface ExpoDeps {
  fetch?: typeof fetch
  accessToken?: string
}

const ticketSchema = z.object({
  status: z.enum(['ok', 'error']),
  id: z.string().optional(),
  message: z.string().optional(),
  details: z.object({ error: z.string().optional() }).optional(),
})

const sendResponseSchema = z.object({ data: z.array(ticketSchema) })

const receiptsResponseSchema = z.object({
  data: z.record(
    z.string(),
    z.object({
      status: z.enum(['ok', 'error']),
      details: z.object({ error: z.string().optional() }).optional(),
    })
  ),
})

export const isDeviceNotRegistered = (r: { error?: string }) =>
  r.error === 'DeviceNotRegistered'

function chunk<T>(items: T[], size: number) {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size)
    out.push(items.slice(i, i + size))
  return out
}

function headers(accessToken?: string) {
  return {
    Accept: 'application/json',
    'Accept-Encoding': 'gzip, deflate',
    'Content-Type': 'application/json',
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
  }
}

/** One ticket per message, in order. A failed batch yields RequestFailed tickets. */
export async function sendExpoPush(
  messages: ExpoMessage[],
  deps: ExpoDeps = {}
): Promise<PushTicket[]> {
  const doFetch = deps.fetch ?? fetch
  const tickets: PushTicket[] = []
  for (const batch of chunk(messages, EXPO_SEND_BATCH)) {
    let parsed: z.infer<typeof sendResponseSchema> | null = null
    try {
      const response = await doFetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: headers(deps.accessToken),
        body: JSON.stringify(batch),
      })
      if (response.ok) {
        const result = sendResponseSchema.safeParse(await response.json())
        if (result.success && result.data.data.length === batch.length)
          parsed = result.data
      }
    } catch {
      parsed = null
    }
    batch.forEach((message, i) => {
      const ticket = parsed?.data[i]
      if (!ticket)
        tickets.push({
          token: message.to,
          status: 'error',
          error: 'RequestFailed',
        })
      else if (ticket.status === 'ok')
        tickets.push({ token: message.to, status: 'ok', id: ticket.id })
      else
        tickets.push({
          token: message.to,
          status: 'error',
          error: ticket.details?.error ?? 'Error',
        })
    })
  }
  return tickets
}

/** Receipts by ticket id. Ids Expo doesn't know yet (or a failed batch) are omitted. */
export async function getExpoReceipts(
  ids: string[],
  deps: ExpoDeps = {}
): Promise<Map<string, PushReceipt>> {
  const doFetch = deps.fetch ?? fetch
  const receipts = new Map<string, PushReceipt>()
  for (const batch of chunk(ids, EXPO_RECEIPT_BATCH)) {
    try {
      const response = await doFetch(EXPO_RECEIPTS_URL, {
        method: 'POST',
        headers: headers(deps.accessToken),
        body: JSON.stringify({ ids: batch }),
      })
      if (!response.ok) continue
      const result = receiptsResponseSchema.safeParse(await response.json())
      if (!result.success) continue
      for (const [id, receipt] of Object.entries(result.data.data))
        receipts.set(id, {
          status: receipt.status,
          ...(receipt.status === 'error'
            ? { error: receipt.details?.error ?? 'Error' }
            : {}),
        })
    } catch {
      continue
    }
  }
  return receipts
}
