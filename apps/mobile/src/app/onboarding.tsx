import { AccountForm } from '@/components/account-form'
import { useAuth } from '@/lib/auth'
export default function OnboardingScreen() {
  const { profile } = useAuth()
  return profile ? <AccountForm profile={profile} onboarding /> : null
}
