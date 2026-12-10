/** Public local-file images use the configured backend only. No customer,
 * publishable-key, cookie or Authorization header is forwarded. */
export function staticImageTarget(value: string | null, backend: string): URL | null {
  if (!value || value.length > 2048 || !value.startsWith("/static/") || value.includes("\\")) return null
  try {
    const origin = new URL(backend).origin
    const url = new URL(value, origin)
    if (url.origin !== origin || !["http:", "https:"].includes(url.protocol) || !url.pathname.startsWith("/static/") || url.hash) return null
    const segments = url.pathname.slice(8).split("/").map(decodeURIComponent)
    if (segments.some(part => !part || part === "." || part === ".." || /[\\/\u0000-\u001f]/.test(part))) return null
    url.pathname = "/static/" + segments.map(encodeURIComponent).join("/")
    return url
  } catch { return null }
}

export async function boundedImage(response: Response, maxBytes = 8 * 1024 * 1024): Promise<Uint8Array | null> {
  if (!response.ok || !response.headers.get("content-type")?.toLowerCase().startsWith("image/") || Number(response.headers.get("content-length")) > maxBytes || !response.body) {
    await response.body?.cancel()
    return null
  }
  const reader = response.body.getReader(), chunks: Uint8Array[] = []
  let length = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    length += value.byteLength
    if (length > maxBytes) { await reader.cancel(); return null }
    chunks.push(value)
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
  return bytes
}
