import { AccountForm } from '@/components/account-form'
import { useAuth } from '@/lib/auth'
export default function EditProfileScreen() {
  const { profile } = useAuth()
  return profile ? <AccountForm profile={profile} /> : null
}
