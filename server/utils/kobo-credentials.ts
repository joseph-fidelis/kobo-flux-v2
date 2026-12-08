import type { H3Event } from "h3"
import { createError, getCookie } from "h3"
import {
  cachedOpenRosaUrl,
  envOpenRosaUrl,
  normalizeKoboApiUrl,
  normalizeOpenRosaUrl,
  openRosaCandidates,
} from "./kobo-openrosa"

export const KOBO_COOKIE_TOKEN = "koboflux_kobo_token"
export const KOBO_COOKIE_BASE_URL = "koboflux_kobo_base_url"
export const KOBO_COOKIE_OPENROSA_URL = "koboflux_kobo_openrosa_url"

export interface KoboCredentials {
  token: string
  baseUrl: string
  /** OpenRosa (submission) server saved with cookie credentials, if known. */
  openRosaUrl: string | null
  source: "cookie" | "env"
}

export interface KoboSettingsStatus {
  configured: boolean
  baseUrl: string | null
  source: "cookie" | "env" | null
  tokenMasked: string | null
  hasCookieCredentials: boolean
  /** Server that receives uploaded submissions; null when it couldn't be found. */
  openRosaUrl: string | null
  /** Best guess to prefill the manual field when detection failed. */
  openRosaSuggestion: string | null
}

const normalizeBaseUrl = normalizeKoboApiUrl

function maskToken(token: string): string {
  if (token.length <= 8) return "••••••••"
  return `${token.slice(0, 4)}••••${token.slice(-4)}`
}

function credentialsFromEnv(): KoboCredentials | null {
  const config = useRuntimeConfig()
  const token = config.koboApiToken?.trim()
  const baseUrl = normalizeBaseUrl(config.koboBaseUrl ?? "")
  if (!token || !baseUrl) return null
  return { token, baseUrl, openRosaUrl: null, source: "env" }
}

function credentialsFromCookies(event: H3Event): KoboCredentials | null {
  const token = getCookie(event, KOBO_COOKIE_TOKEN)?.trim()
  const baseUrl = normalizeBaseUrl(getCookie(event, KOBO_COOKIE_BASE_URL) ?? "")
  if (!token || !baseUrl) return null
  const openRosaUrl = normalizeOpenRosaUrl(getCookie(event, KOBO_COOKIE_OPENROSA_URL) ?? "")
  return { token, baseUrl, openRosaUrl, source: "cookie" }
}

export function resolveKoboCredentials(event: H3Event): KoboCredentials | null {
  return credentialsFromCookies(event) ?? credentialsFromEnv()
}

export function requireKoboCredentials(event: H3Event): KoboCredentials {
  const credentials = resolveKoboCredentials(event)
  if (!credentials) {
    throw createError({
      statusCode: 401,
      statusMessage: "Kobo credentials not configured. Open Settings.",
    })
  }
  return credentials
}

/**
 * OpenRosa base URLs to submit to, best first. A known URL (saved with cookie
 * credentials, or the env override / detection) is used alone; otherwise the
 * likely candidates, which callers try in turn while they answer 404.
 */
export async function resolveOpenRosaUrls(credentials: KoboCredentials): Promise<string[]> {
  const known = await knownOpenRosaUrl(credentials)
  return known ? [known] : openRosaCandidates(credentials.baseUrl)
}

/**
 * Saved (cookie) or configured (env) submission server; otherwise detected.
 * Detection also covers sessions saved before the server was stored in a cookie.
 */
async function knownOpenRosaUrl(credentials: KoboCredentials): Promise<string | null> {
  if (credentials.source === "env") return envOpenRosaUrl(credentials.baseUrl, credentials.token)
  return credentials.openRosaUrl ?? cachedOpenRosaUrl(credentials.baseUrl, credentials.token)
}

export async function getKoboSettingsStatus(
  event: H3Event,
  /**
   * Cookie credentials just saved (or null when just cleared): setCookie and
   * deleteCookie don't change the cookies of the current request.
   */
  saved?: KoboCredentials | null,
): Promise<KoboSettingsStatus> {
  const fromCookie = saved === undefined ? credentialsFromCookies(event) : saved
  const fromEnv = credentialsFromEnv()
  const active = fromCookie ?? fromEnv

  const openRosaUrl = active ? await knownOpenRosaUrl(active) : null

  return {
    configured: Boolean(active),
    baseUrl: active?.baseUrl ?? null,
    source: active?.source ?? null,
    tokenMasked: active ? maskToken(active.token) : null,
    hasCookieCredentials: Boolean(fromCookie),
    openRosaUrl,
    openRosaSuggestion: active && !openRosaUrl ? (openRosaCandidates(active.baseUrl)[0] ?? null) : null,
  }
}

export function koboSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  }
}

/** Checks the token against the API host; returns the normalized API base URL. */
export async function validateKoboCredentials(
  token: string,
  baseUrl: string,
): Promise<string> {
  const normalized = normalizeBaseUrl(baseUrl)
  if (!normalized) {
    throw createError({
      statusCode: 400,
      statusMessage: "That doesn't look like a server address. Try kf.kobotoolbox.org, eu.kobotoolbox.org, or your own Kobo server's address.",
    })
  }

  const trimmedToken = token.trim()
  if (!trimmedToken) {
    throw createError({
      statusCode: 400,
      statusMessage: "Kobo API token is required",
    })
  }

  try {
    await $fetch(`${normalized}/me/`, {
      headers: {
        Authorization: `Token ${trimmedToken}`,
        Accept: "application/json",
      },
    })
    return normalized
  } catch (err: unknown) {
    const fetchErr = err as {
      response?: { status?: number }
      data?: { detail?: string; message?: string }
      message?: string
    }

    const status = fetchErr.response?.status
    const host = new URL(normalized).host
    let message: string
    if (status === 401 || status === 403) {
      message = `${host} rejected the API token. Copy it again from ${host}/token/ and make sure it belongs to this server.`
    }
    else if (status === 404 || !status) {
      message = `No Kobo server answered at ${host}. Check the address — it's the one you use to open KoboToolbox in your browser.`
    }
    else {
      message = fetchErr.data?.detail
        ?? fetchErr.data?.message
        ?? `Could not connect to ${host} (HTTP ${status}).`
    }

    throw createError({ statusCode: 400, statusMessage: message })
  }
}
