/**
 * KoboToolbox serves the web app/API (kf.*) and the OpenRosa endpoints that
 * accept submissions (kc.*) on different hosts. POSTing a submission to the kf
 * host returns 404, so submissions must go to the matching kc host.
 */
const KNOWN_OPENROSA_HOSTS: Record<string, string> = {
  'kf.kobotoolbox.org': 'kc.kobotoolbox.org',
  'eu.kobotoolbox.org': 'kc-eu.kobotoolbox.org',
}

/**
 * OpenRosa base URLs to try, best guess first. Callers should try the next one
 * only when a request 404s (endpoint missing, so nothing was stored).
 * NUXT_KOBO_OPENROSA_URL overrides everything for unusual self-hosted setups.
 */
export function openRosaBaseUrls(apiBaseUrl: string): string[] {
  const override = useRuntimeConfig().koboOpenRosaUrl?.trim().replace(/\/$/, '')
  if (override) return [override]

  const candidates: string[] = []
  try {
    const url = new URL(apiBaseUrl)
    const mapped = KNOWN_OPENROSA_HOSTS[url.host]
      ?? (url.host.startsWith('kf.') ? `kc.${url.host.slice(3)}` : undefined)
    if (mapped) candidates.push(`${url.protocol}//${mapped}`)
  }
  catch {
    // Invalid base URL: fall through to the base URL itself.
  }
  candidates.push(apiBaseUrl.replace(/\/$/, ''))
  return [...new Set(candidates)]
}
