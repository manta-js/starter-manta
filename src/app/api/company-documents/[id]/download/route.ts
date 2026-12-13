import { NextRequest, NextResponse } from "next/server"
import { cookies } from "next/headers"
import { getConfig } from "@/lib/server/config"
import { readCapabilities } from "@/lib/server/commercial"
import { documentRequest } from "@/lib/server/document-protocol"
import { documentDownloadResponse } from "@/lib/server/document-download"
export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export async function GET(request: NextRequest, context: {params: Promise<{id:string}>}) {
  const headers = {"Cache-Control":"private, no-store"}
  try {
    const config = getConfig()
    const token = (await cookies()).get(`manta_${config.mode}_auth`)?.value
    if (!token) return NextResponse.json({error:"Sign in to download Company documents"},{status:401,headers})
    if (config.mode === "b2c") return NextResponse.json({error:"Choose a Company workspace"},{status:403,headers})
    const {id} = await context.params
    let resource
    try {
      const orderId = request.nextUrl.searchParams.get("order_id")
      resource = documentRequest(request.nextUrl.searchParams.get("company_id") ?? "personal",orderId === null ? "downloadDocument" : "downloadOrderDocument",config,{documentId:id,...(orderId === null ? {} : {orderId})})
    }
    catch { return NextResponse.json({error:"Invalid Company document"},{status:400,headers}) }
    const upstreamHeaders = {"x-publishable-api-key":config.key,authorization:`Bearer ${token}`}
    const capabilityResponse = await fetch(new URL("/store/b2b/starter-capabilities",config.backend),{headers:upstreamHeaders,cache:"no-store",redirect:"manual",signal:AbortSignal.timeout(30000)})
    if (!capabilityResponse.ok) return documentDownloadResponse(capabilityResponse)
    const capabilities = readCapabilities(await capabilityResponse.json())
    if (!capabilities.documents?.installed || !capabilities.documents.read) return NextResponse.json({error:"Company documents are unavailable"},{status:403,headers})
    const url = new URL(resource.path,config.backend)
    for (const [key,value] of Object.entries(resource.query)) url.searchParams.set(key,value)
    const response = await fetch(url,{headers:upstreamHeaders,cache:"no-store",redirect:"manual",signal:AbortSignal.timeout(60000)})
    return documentDownloadResponse(response)
  } catch { return NextResponse.json({error:"Document download is unavailable"},{status:503,headers}) }
}
