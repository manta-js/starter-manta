import { NextRequest, NextResponse } from "next/server"
import { getConfig } from "@/lib/server/config"
import { accountRecoveryRequest } from "@/lib/server/account-recovery"
import { isSameOriginRequest } from "@/lib/server/request-origin"
import { object } from "@/lib/server/mapping"
export const runtime="nodejs"
export const dynamic="force-dynamic"
export async function POST(request:NextRequest) {
  const reply=(value:object,status=200)=>NextResponse.json(value,{status,headers:{"Cache-Control":"private, no-store"}})
  if(!isSameOriginRequest({origin:request.headers.get("origin"),host:request.headers.get("host"),protocol:request.nextUrl.protocol,configuredOrigin:process.env.MANTA_PUBLIC_ORIGIN}))return reply({error:"Cross-origin operations are not allowed"},403)
  if(!request.headers.get("content-type")?.startsWith("application/json"))return reply({error:"Send a JSON request"},415)
  try {
    const reader=request.body?.getReader()
    if(!reader)return reply({error:"Send a JSON request"},400)
    const chunks:Uint8Array[]=[]
    let size=0
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>20000){await reader.cancel();return reply({error:"Request is too large"},413)}chunks.push(value)}
    let operation:ReturnType<typeof accountRecoveryRequest>
    try {operation=accountRecoveryRequest(object(JSON.parse(Buffer.concat(chunks).toString("utf8"))))}catch(error){return reply({error:error instanceof Error?error.message:"Check your request."},400)}
    const config=getConfig()
    let response:Response
    try {response=await fetch(new URL(operation.path,config.backend),{method:"POST",headers:{"content-type":"application/json","x-publishable-api-key":config.key,...(operation.token?{authorization:`Bearer ${operation.token}`}:{})},body:JSON.stringify(operation.body),cache:"no-store",signal:AbortSignal.timeout(30000)})}catch{return reply({error:"The request could not be confirmed. Request a new reset link before trying again."},502)}
    if(!response.ok)return reply({error:operation.token?"This reset link could not be used. Request a new link.":"Password recovery is unavailable. Try again later."},response.status)
    return reply({success:true})
  }catch{return reply({error:"Password recovery is unavailable. Try again later."},503)}
}
