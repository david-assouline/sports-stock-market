import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import connectDB from '@/lib/db/mongoose'
import UserModel from '@/lib/db/models/User'

export default async function PortfolioRedirectPage() {
  // Get authenticated user
  const { userId } = await auth()

  if (!userId) {
    // Redirect to sign-in if not authenticated
    redirect('/sign-in')
  }

  // Get user's username
  await connectDB()
  const user = await UserModel.findOne({ clerkId: userId }).lean()

  if (!user?.username) {
    // If user doesn't have a username (shouldn't happen based on user's input),
    // redirect to dashboard
    redirect('/dashboard')
  }

  // Redirect to the user's portfolio page
  redirect(`/portfolio/${user.username}`)
}
