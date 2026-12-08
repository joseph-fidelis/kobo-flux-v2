/**
 * KoboToolbox serves the web app/API (kf.*) and the OpenRosa endpoints that
 * accept submissions (kc.*) on different hosts. POSTing a submission to the kf
 * host returns 404, so submissions must go to the matching kc host.
 *
 * Instead of asking users for both, we take whatever server address they paste,
 * normalize it to the API host, and detect the OpenRosa host by probing
 * `HEAD {candidate}/submission`: an OpenRosa server answers 204 (or 401 without
 * valid auth), anything else answers 404.
 */

/** API host → OpenRosa host for the public KoboToolbox servers. */
const KNOWN_OPENROSA_HOSTS: Record<string, string> = {
  'kf.kobotoolbox.org': 'kc.kobotoolbox.org',
  'eu.kobotoolbox.org': 'kc-eu.kobotoolbox.org',
}

/** Non-API hosts people commonly paste (OpenRosa, Enketo) → their API host. */
const KNOWN_API_HOSTS: Record<string, string> = {
  'kc.kobotoolbox.org': 'kf.kobotoolbox.org',
  'ee.kobotoolbox.org': 'kf.kobotoolbox.org',
  'kc-eu.kobotoolbox.org': 'eu.kobotoolbox.org',
  'ee-eu.kobotoolbox.org': 'eu.kobotoolbox.org',
}

const PROBE_TIMEOUT_MS = 6000

function parseServerUrl(raw: string): URL | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const isLocal = /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/i.test(trimmed)
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
    ? trimmed
    : `${isLocal ? 'http' : 'https'}://${trimmed}`
  try {
    const url = new URL(withScheme)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    if (!url.hostname.includes('.') && url.hostname !== 'localhost') return null
    return url
  }
  catch {
    return null
  }
}

/**
 * Turn any Kobo address someone might paste (with or without https://, with a
 * path like /#/forms, or a kc./ee. host) into the API base URL, e.g.
 * "eu.kobotoolbox.org/#/forms" → "https://eu.kobotoolbox.org",
 * "https://kc.myorg.org/x" → "https://kf.myorg.org".
 */
export function normalizeKoboApiUrl(raw: string): string | null {
  const url = parseServerUrl(raw)
  if (!url) return null
  let host = url.host
  if (KNOWN_API_HOSTS[host]) host = KNOWN_API_HOSTS[host]!
  else if (/^(kc|ee)\./i.test(host)) host = `kf.${host.slice(3)}`
  return `${url.protocol}//${host}`
}

/** Origin of an OpenRosa server address (paths and trailing slashes dropped). */
export function normalizeOpenRosaUrl(raw: string): string | null {
  const url = parseServerUrl(raw)
  return url ? `${url.protocol}//${url.host}` : null
}

/** Likely OpenRosa base URLs for an API base URL, best guess first. */
export function openRosaCandidates(apiBaseUrl: string): string[] {
  const candidates: string[] = []
  const url = parseServerUrl(apiBaseUrl)
  if (url) {
    const origin = (host: string) => `${url.protocol}//${host}`
    const known = KNOWN_OPENROSA_HOSTS[url.host]
    if (known) {
      // Public servers: never guess a sibling (e.g. the global kc for an EU account).
      candidates.push(origin(known))
    }
    else if (url.host.startsWith('kf.')) {
      candidates.push(origin(`kc.${url.host.slice(3)}`))
    }
    else {
      // e.g. kobo.myorg.org → kc.myorg.org (kobo-install's kf./kc./ee. layout)
      const parts = url.host.split('.')
      if (parts.length > 2) candidates.push(origin(`kc.${parts.slice(1).join('.')}`))
      candidates.push(origin(`kc.${url.host}`))
    }
    // Single-host setups serve OpenRosa from the API host itself.
    candidates.push(origin(url.host))
  }
  return [...new Set(candidates)]
}

/** True when `baseUrl` answers like an OpenRosa server. */
export async function isOpenRosaServer(baseUrl: string, token?: string): Promise<boolean> {
  try {
    const response = await fetch(`${baseUrl}/submission`, {
      method: 'HEAD',
      headers: token ? { Authorization: `Token ${token}` } : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    })
    return response.status === 204 || response.status === 401 || response.status === 200
  }
  catch {
    return false
  }
}

/** Probe the candidates in order and return the first OpenRosa server found. */
export async function discoverOpenRosaUrl(apiBaseUrl: string, token?: string): Promise<string | null> {
  for (const candidate of openRosaCandidates(apiBaseUrl)) {
    if (await isOpenRosaServer(candidate, token)) return candidate
  }
  return null
}

/** Detections per API base URL, so status checks and uploads don't re-probe. */
const detected = new Map<string, string>()

/** Detect once per server and remember successful results. */
export async function cachedOpenRosaUrl(apiBaseUrl: string, token: string): Promise<string | null> {
  const hit = detected.get(apiBaseUrl)
  if (hit) return hit
  const found = await discoverOpenRosaUrl(apiBaseUrl, token)
  if (found) detected.set(apiBaseUrl, found)
  return found
}

/** OpenRosa URL for env-based credentials: NUXT_KOBO_OPENROSA_URL, else detected. */
export async function envOpenRosaUrl(apiBaseUrl: string, token: string): Promise<string | null> {
  const override = normalizeOpenRosaUrl(useRuntimeConfig().koboOpenRosaUrl ?? '')
  return override ?? cachedOpenRosaUrl(apiBaseUrl, token)
}
