import { proxyToKobo } from "../../utils/proxy-kobo"

/** Bare `/me` — the catch-all in `[...path].ts` only covers `/me/<something>`. */
export default defineEventHandler((event) => proxyToKobo(event, "/me"))
