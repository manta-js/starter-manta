import {NextRequest, NextResponse} from "next/server"
import {isSameOriginRequest} from "@/lib/server/request-origin"
import {cookies} from "next/headers"
import {getConfig} from "@/lib/server/config"
import {documentRequest} from "@/lib/server/document-protocol"
import {documentDownloadResponse} from "@/lib/server/document-download"
export async function download(request: NextRequest, context: {params: Promise<{id:string}>}) {
  const headers = {"Cache-Control":"private, no-store"}
  try {
    const config = getConfig()
    const token = (await cookies()).get(`manta_${config.mode}_auth`)?.value
    if (!token) return NextResponse.json({error:"Sign in to download Company documents"},{status:401,headers})
    if (config.mode === "b2c") return NextResponse.json({error:"Choose a Company workspace"},{status:403,headers})
    const {id} = await context.params
    if (!isSameOriginRequest({origin:request.headers.get("origin"),host:request.headers.get("host"),protocol:request.nextUrl.protocol,configuredOrigin:process.env.MANTA_PUBLIC_ORIGIN})) return NextResponse.json({error:"Cross-origin operations are not allowed"},{status:403,headers})
    if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded") || Number(request.headers.get("content-length") ?? Infinity)>512) return NextResponse.json({error:"Invalid download form"},{status:400,headers})
    const companyId = (await request.formData()).get("scope")
    if (typeof companyId !== "string") return NextResponse.json({error:"Choose a Company workspace"},{status:400,headers})
    let resource
    try {
      const orderId = request.nextUrl.searchParams.get("order_id")
      resource = documentRequest(companyId,orderId === null ? "downloadDocument" : "downloadOrderDocument",config,{documentId:id,...(orderId === null ? {} : {orderId})})
    }
    catch { return NextResponse.json({error:"Invalid Company document"},{status:400,headers}) }
    const upstreamHeaders = {"X-Manta-Company-Id":companyId,"x-publishable-api-key":config.key,authorization:`Bearer ${token}`}
    const url = new URL(resource.path,config.backend)
    for (const [key,value] of Object.entries(resource.query)) url.searchParams.set(key,value)
    const response = await fetch(url,{headers:upstreamHeaders,cache:"no-store",redirect:"manual",signal:AbortSignal.timeout(60000)})
    return documentDownloadResponse(response)
  } catch { return NextResponse.json({error:"Document download is unavailable"},{status:503,headers}) }
}
