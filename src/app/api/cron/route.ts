import { NextRequest, NextResponse } from 'next/server'
import { updateTeamPricingCron } from '@/lib/services/team-pricing'

// Use Node.js runtime for database operations
export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  // Verify the request is from Vercel Cron
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    console.log('🚀 Cron job started at:', new Date().toISOString())

    // Update team stock fundamentals and league-specific prices
    const result = await updateTeamPricingCron()

    if (!result.success) {
      console.error(
        '⚠️ Team stock update completed with errors:',
        result.errors
      )
    }

    console.log('✅ Cron job completed at:', new Date().toISOString())

    return NextResponse.json({
      success: result.success,
      message: `Updated ${result.updated} teams`,
      updated: result.updated,
      errors: result.errors.length > 0 ? result.errors : undefined,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('❌ Cron job error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    )
  }
}
