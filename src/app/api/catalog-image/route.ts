import { NextRequest } from "next/server"
import { getConfig } from "@/lib/server/config"
import { staticImageTarget, boundedImage } from "@/lib/server/catalog-image"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export async function GET(request: NextRequest) {
  try {
    const target = staticImageTarget(request.nextUrl.searchParams.get("path"), getConfig().backend)
    if (!target) return new Response(null, { status: 400 })
    const upstream = await fetch(target, { redirect: "error", signal: AbortSignal.timeout(10000), cache: "no-store" })
    const bytes = await boundedImage(upstream)
    if (!bytes) return new Response(null, { status: upstream.status === 404 ? 404 : 502 })
    return new Response(Buffer.from(bytes), { headers: {
      "Content-Type": upstream.headers.get("content-type")!,
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "public, max-age=60",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox; default-src 'none'; script-src 'none'; style-src 'unsafe-inline'",
    } })
  } catch { return new Response(null, { status: 503 }) }
}
