import type { CurrentUser } from '~/lib/models/UserOrgUsage'
import { useUserOrgApi } from '~/services/user-org.service'

/**
 * The signed-in Kobo user (`/me`), fetched once and shared app-wide.
 * Fails quietly: the sidebar should never break because `/me` did.
 */
export function useCurrentUser() {
  const user = useState<CurrentUser | null>('current-user', () => null)
  const loaded = useState('current-user-loaded', () => false)
  const loading = useState('current-user-loading', () => false)
  const { getCurrentUser } = useUserOrgApi()

  async function load(force = false) {
    if (loaded.value && !force) return
    loaded.value = true
    loading.value = true
    try {
      user.value = await getCurrentUser()
    }
    catch {
      user.value = null
    }
    finally {
      loading.value = false
    }
  }

  const displayName = computed(() => {
    const u = user.value
    if (!u) return ''
    const full = `${u.first_name ?? ''} ${u.last_name ?? ''}`.trim()
    return full || u.extra_details?.name?.trim() || u.username
  })

  const initials = computed(() => {
    const parts = displayName.value.split(/[\s._-]+/).filter(Boolean)
    return (parts.length > 1 ? parts[0]![0]! + parts[1]![0]! : displayName.value.slice(0, 2)).toUpperCase()
  })

  return { user, loading, displayName, initials, load }
}
