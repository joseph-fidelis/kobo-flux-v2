export default defineNuxtRouteMiddleware(async (to) => {
  if (to.path === '/settings') {
    return
  }

  // useRequestFetch forwards the browser's cookies during SSR; plain $fetch does not,
  // which made every full page load look unconfigured and bounce to /settings.
  const requestFetch = useRequestFetch()

  try {
    const status = await requestFetch<{ configured: boolean }>('/api/kobo/settings')
    if (!status.configured) {
      if (import.meta.client) {
        useAnalytics().track('unconfigured_redirect', { from_path: to.path })
      }
      return navigateTo('/settings')
    }
  } catch {
    if (import.meta.client) {
      useAnalytics().track('unconfigured_redirect', { from_path: to.path })
    }
    return navigateTo('/settings')
  }
})
