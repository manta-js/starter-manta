export type OriginRequest = {
  origin: string | null
  host: string | null
  protocol: string
  configuredOrigin?: string
}

function parseOrigin(value: string | null | undefined, configured = false) {
  if (typeof value !== "string") return null
  try {
    const url = new URL(value)
    if (url.protocol !== "http:" && url.protocol !== "https:") return null
    // Browser Origin is a serialized origin, never a URL containing credentials,
    // a path, query or fragment. A configured origin may have a trailing slash.
    if (value !== url.origin && !(configured && value === `${url.origin}/`))
      return null
    return url
  } catch {
    return null
  }
}

function authorityOrigin(host: string | null, protocol: string) {
  if (!host || host.length > 320) return null
  const match = /^(\[[0-9a-fA-F:.]+\]|[a-zA-Z0-9.-]+)(?::([0-9]{1,5}))?$/.exec(host)
  if (!match) return null
  const hostname = match[1]
  if (match[2] && (Number(match[2]) < 1 || Number(match[2]) > 65535)) return null
  if (!hostname.startsWith("[")) {
    const labels = hostname.replace(/\.$/, "").split(".")
    if (labels.some(label => label.length > 63 || !/^[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/.test(label)))
      return null
  }
  try {
    const url = new URL(`${protocol}//${host}`)
    // Reject noncanonical IP aliases rather than broaden Host authority.
    if (url.hostname.toLowerCase() !== hostname.toLowerCase()) return null
    return url.origin
  } catch {
    return null
  }
}

/** Host is the actual incoming authority. Forwarding headers and Next's
 * normalized hostname never grant access. A configured public origin pins the
 * external scheme for TLS termination; the proxy must preserve the public Host.
 */
export function isSameOriginRequest(request: OriginRequest): boolean {
  if (request.protocol !== "http:" && request.protocol !== "https:") return false
  const origin = parseOrigin(request.origin)
  if (!origin) return false
  const configured = request.configuredOrigin === undefined
    ? null
    : parseOrigin(request.configuredOrigin, true)
  if (request.configuredOrigin !== undefined && !configured) return false
  const expected = authorityOrigin(request.host, configured?.protocol ?? request.protocol)
  if (!expected || (configured && expected !== configured.origin)) return false
  return origin.origin === expected
}
