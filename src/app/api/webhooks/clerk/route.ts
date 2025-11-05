import { Webhook } from 'svix'
import { headers } from 'next/headers'
import { WebhookEvent } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import {
  createUserWithBalance,
  updateLastLoginAt,
} from '@/lib/db/repositories/user'
import { sendNewUserNotification } from '@/lib/email/resend'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  // Get the Webhook secret from environment variables
  const WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET

  if (!WEBHOOK_SECRET) {
    console.error('[WEBHOOK] Missing CLERK_WEBHOOK_SECRET environment variable')
    return NextResponse.json(
      { error: 'Server configuration error' },
      { status: 500 }
    )
  }

  // Get the headers
  const headerPayload = await headers()
  const svix_id = headerPayload.get('svix-id')
  const svix_timestamp = headerPayload.get('svix-timestamp')
  const svix_signature = headerPayload.get('svix-signature')

  // If there are no headers, error out
  if (!svix_id || !svix_timestamp || !svix_signature) {
    console.error('[WEBHOOK] Missing svix headers')
    return NextResponse.json({ error: 'Missing headers' }, { status: 400 })
  }

  // Get the body
  const payload = await req.json()
  const body = JSON.stringify(payload)

  // Create a new Svix instance with your webhook secret
  const wh = new Webhook(WEBHOOK_SECRET)

  let evt: WebhookEvent

  // Verify the webhook signature
  try {
    evt = wh.verify(body, {
      'svix-id': svix_id,
      'svix-timestamp': svix_timestamp,
      'svix-signature': svix_signature,
    }) as WebhookEvent
  } catch (err) {
    console.error('[WEBHOOK] Error verifying webhook:', err)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  // Handle the webhook event
  const eventType = evt.type

  if (eventType === 'session.created') {
    // Track user login when a new session is created
    const { user_id } = evt.data

    if (!user_id) {
      console.error('[WEBHOOK] No user_id found in session.created event')
      return NextResponse.json({ error: 'Missing user_id' }, { status: 400 })
    }

    try {
      await updateLastLoginAt(user_id)

      return NextResponse.json({
        success: true,
        message: 'Login tracked',
      })
    } catch (error) {
      console.error('[WEBHOOK] Error updating lastLoginAt:', error)
      // Don't fail the webhook if this fails - just log it
      return NextResponse.json(
        { success: true, warning: 'Login tracking failed' },
        { status: 200 }
      )
    }
  }

  if (eventType === 'user.created') {
    const { id, email_addresses, username } = evt.data

    // Get primary email
    const primaryEmail = email_addresses.find(
      (email) => email.id === evt.data.primary_email_address_id
    )

    if (!primaryEmail) {
      console.error('[WEBHOOK] No primary email found for user:', id)
      return NextResponse.json(
        { error: 'No primary email found' },
        { status: 400 }
      )
    }

    try {
      console.log('[WEBHOOK] Creating new user:', id)

      // Create user in database with $10,000 starting balance
      const userId = await createUserWithBalance({
        clerkId: id,
        email: primaryEmail.email_address,
        username: username || undefined,
        balance: 10000, // $10,000 starting balance
      })

      console.log('[WEBHOOK] ✅ User created successfully:', {
        clerkId: id,
        email: primaryEmail.email_address,
        dbUserId: userId,
        balance: 10000,
      })

      // Send email notification to admin (don't fail webhook if email fails)
      try {
        await sendNewUserNotification({
          email: primaryEmail.email_address,
          username: username || undefined,
          clerkId: id,
        })
        console.log('[WEBHOOK] ✅ Email notification sent to admin')
      } catch (emailError) {
        console.error(
          '[WEBHOOK] ⚠️ Failed to send email notification:',
          emailError
        )
        // Don't fail the webhook if email fails
      }

      return NextResponse.json({
        success: true,
        userId: userId,
        message: 'User created with $10,000 starting balance',
      })
    } catch (error) {
      console.error('[WEBHOOK] Error creating user:', error)

      // Check if user already exists (duplicate key error)
      if (error instanceof Error && error.message.includes('duplicate key')) {
        console.log('[WEBHOOK] User already exists:', id)
        return NextResponse.json(
          { success: true, message: 'User already exists' },
          { status: 200 }
        )
      }

      return NextResponse.json(
        {
          error: 'Failed to create user',
          details: error instanceof Error ? error.message : 'Unknown error',
        },
        { status: 500 }
      )
    }
  }

  // For other webhook events, just acknowledge
  return NextResponse.json({ received: true })
}
