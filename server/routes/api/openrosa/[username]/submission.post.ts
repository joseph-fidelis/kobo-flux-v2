import { createError, getRouterParam, readBody, setResponseStatus } from "h3"
import { requireKoboCredentials } from "../../../../utils/kobo-credentials"
import { openRosaBaseUrls } from "../../../../utils/kobo-openrosa"

interface KoboSubmissionPayload {
  id: string
  submission: Record<string, unknown>
}

/**
 * Proxy a single OpenRosa JSON submission to Kobo.
 * Upstream: POST {openRosaBaseUrl}/{username}/submission, where the OpenRosa
 * host is Kobo's kc.* server (the kf.* API host 404s on this path).
 *
 * Always responds with HTTP 200 and { status, data } so batch uploads can handle per-row failures.
 */
export default defineEventHandler(async (event) => {
  const { token, baseUrl } = requireKoboCredentials(event)

  const username = getRouterParam(event, "username")
  if (!username?.trim()) {
    throw createError({
      statusCode: 400,
      statusMessage: "Username is required in the submission path",
    })
  }

  const body = await readBody<KoboSubmissionPayload>(event)
  if (!body?.id || !body?.submission) {
    throw createError({
      statusCode: 400,
      statusMessage: "Request body must include id and submission",
    })
  }

  const headers = {
    Authorization: `Token ${token}`,
    Accept: "application/json",
    "Content-Type": "application/json",
  }

  setResponseStatus(event, 200)
  const candidates = openRosaBaseUrls(baseUrl)
  let lastFailure: { status: number, data: unknown } | null = null

  for (const openRosaBase of candidates) {
    const target = `${openRosaBase}/${encodeURIComponent(username)}/submission`
    try {
      const response = await $fetch.raw(target, {
        method: "POST",
        headers,
        body,
      })
      return { status: response.status, data: response._data }
    } catch (err: unknown) {
      const fetchErr = err as {
        response?: { status?: number }
        data?: unknown
        message?: string
      }
      const status = fetchErr.response?.status ?? 502
      lastFailure = {
        status,
        data: fetchErr.data ?? { message: fetchErr.message ?? "Kobo submission failed" },
      }
      // 404 = no OpenRosa endpoint at this host (nothing stored): try the next one.
      if (status !== 404) return lastFailure
    }
  }

  return lastFailure ?? { status: 502, data: { message: "Kobo submission failed" } }
})
