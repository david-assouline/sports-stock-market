'use server'

import { createClient } from '@/lib/supabase/server'
import { sendFeedbackNotification } from '@/lib/email/resend'

export async function submitFeedback(data: { message: string; page?: string }) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const message = data.message.trim()
  if (!message) return { error: 'Message is required' }
  if (message.length > 2000) return { error: 'Message is too long' }

  const { error } = await supabase
    .from('feedback')
    .insert({ user_id: user.id, message, page: data.page ?? null })

  if (error) return { error: 'Failed to submit feedback' }

  // Fetch username for the notification email (best-effort, don't block on failure)
  const { data: profile } = await supabase
    .from('users')
    .select('username')
    .eq('id', user.id)
    .single()

  sendFeedbackNotification({
    username: profile?.username ?? 'Unknown',
    email: user.email ?? '',
    message,
    page: data.page,
  }).catch(console.error)

  return { success: true }
}
