import { createError, deleteCookie, readBody, setCookie } from "h3"
import {
  KOBO_COOKIE_BASE_URL,
  KOBO_COOKIE_OPENROSA_URL,
  KOBO_COOKIE_TOKEN,
  getKoboSettingsStatus,
  koboSessionCookieOptions,
  validateKoboCredentials,
} from "../../../utils/kobo-credentials"
import {
  discoverOpenRosaUrl,
  isOpenRosaServer,
  normalizeOpenRosaUrl,
} from "../../../utils/kobo-openrosa"

interface SaveKoboSettingsBody {
  token?: string
  /** Any address of the Kobo server; normalized to its API host. */
  baseUrl?: string
  /** Optional submission (OpenRosa) server for self-hosted setups detection can't find. */
  openRosaUrl?: string
}

export default defineEventHandler(async (event) => {
  const body = await readBody<SaveKoboSettingsBody>(event)
  const token = typeof body?.token === "string" ? body.token.trim() : ""
  const rawBaseUrl = typeof body?.baseUrl === "string" ? body.baseUrl.trim() : ""
  const rawOpenRosaUrl = typeof body?.openRosaUrl === "string" ? body.openRosaUrl.trim() : ""

  const baseUrl = await validateKoboCredentials(token, rawBaseUrl)

  let openRosaUrl: string | null
  if (rawOpenRosaUrl) {
    openRosaUrl = normalizeOpenRosaUrl(rawOpenRosaUrl)
    if (!openRosaUrl || !(await isOpenRosaServer(openRosaUrl, token))) {
      throw createError({
        statusCode: 400,
        statusMessage: `${openRosaUrl ? new URL(openRosaUrl).host : rawOpenRosaUrl} doesn't accept submissions. On self-hosted Kobo it's usually the kc. address (e.g. kc.yourdomain.org).`,
      })
    }
  }
  else {
    openRosaUrl = await discoverOpenRosaUrl(baseUrl, token)
  }

  const cookieOptions = koboSessionCookieOptions()
  setCookie(event, KOBO_COOKIE_TOKEN, token, cookieOptions)
  setCookie(event, KOBO_COOKIE_BASE_URL, baseUrl, cookieOptions)
  if (openRosaUrl) setCookie(event, KOBO_COOKIE_OPENROSA_URL, openRosaUrl, cookieOptions)
  else deleteCookie(event, KOBO_COOKIE_OPENROSA_URL, cookieOptions)

  return getKoboSettingsStatus(event, { token, baseUrl, openRosaUrl, source: "cookie" })
})
