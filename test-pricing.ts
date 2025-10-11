import { updateTeamPricingCron } from './src/lib/services/team-pricing'

async function main() {
  console.log('🚀 Testing team pricing update...\n')

  try {
    const result = await updateTeamPricingCron()

    console.log('\n📊 Update Summary:')
    console.log(`   Success: ${result.success}`)
    console.log(`   Teams Updated: ${result.updated}`)
    console.log(`   Errors: ${result.errors.length}`)

    if (result.errors.length > 0) {
      console.log('\n⚠️  Errors encountered:')
      result.errors.forEach((error) => console.log(`   - ${error}`))
    }

    process.exit(result.success ? 0 : 1)
  } catch (error) {
    console.error('\n❌ Fatal error:', error)
    process.exit(1)
  }
}

main()
