import type {NextRequest} from "next/server"
import {documentDownload} from "@manta/features.server"
export const runtime="nodejs"
export const dynamic="force-dynamic"
export async function POST(request:NextRequest,context:{params:Promise<{id:string}>}){return documentDownload(request,context)}
