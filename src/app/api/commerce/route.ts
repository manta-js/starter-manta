import { NextRequest, NextResponse } from "next/server"
import { commerce, CommerceError } from "@/lib/server/commerce"
import { isSameOriginRequest } from "@/lib/server/request-origin"
import { object, text } from "@/lib/server/mapping"
export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export async function POST(request: NextRequest) {
  if(!isSameOriginRequest({origin:request.headers.get("origin"),host:request.headers.get("host"),protocol:request.nextUrl.protocol,configuredOrigin:process.env.MANTA_PUBLIC_ORIGIN})) return NextResponse.json({error:"Cross-origin operations are not allowed"},{status:403})
  if(!request.headers.get("content-type")?.startsWith("application/json")) return NextResponse.json({error:"Send a JSON request"},{status:415})
  if(Number(request.headers.get("content-length"))>8*1024*1024)return NextResponse.json({error:"Request is too large"},{status:413})
  try {
    const reader=request.body?.getReader()
    if(!reader)throw new CommerceError("Send a JSON request")
    const chunks:Uint8Array[]=[]
    let size=0
    for(;;) {
      const {done,value}=await reader.read()
      if(done)break
      size+=value.byteLength
      if(size>8*1024*1024){await reader.cancel();throw new CommerceError("Request is too large",413)}
      chunks.push(value)
    }
    let parsed:unknown
    try {parsed=JSON.parse(Buffer.concat(chunks).toString("utf8"))} catch {throw new CommerceError("Invalid JSON request")}
    const body=object(parsed)
    if(size>65536&&body.action!=="uploadBankProof")throw new CommerceError("Request is too large",413)
    const response=await commerce(text(body.action),text(body.scope)||"personal",object(body.input))
    return NextResponse.json(response,{status:body.action === "generateLineSheet" ? 202 : 200,headers:{"Cache-Control":"private, no-store"}})
  } catch(error) {
    return NextResponse.json({error:error instanceof CommerceError ? error.message : "The commerce service is unavailable. Refresh before trying again."},{status:error instanceof CommerceError ? error.status : 503,headers:{"Cache-Control":"private, no-store"}})
  }
}
