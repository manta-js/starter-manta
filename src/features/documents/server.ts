import type {Entity} from "@/lib/server/mapping"
import {download} from "./download"
import type {ServerFeature} from "@/features/server-context"
import {CommerceError, identifier} from "@/lib/server/commerce-guards"
import {object, text} from "@/lib/server/mapping"
import {documentRequest} from "@/lib/server/document-protocol"
function publicDocument(value: unknown, orderId?: string) {
  const document = object(value)
  if (typeof document.id !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(document.id) || !text(document.filename) || !text(document.format) || !["queued","running","uploading","ready","failed","cancelled"].includes(text(document.status))) throw new CommerceError("Document status is unavailable",502)
  const metadata = object(document.metadata)
  if (orderId !== undefined && (metadata.order_id !== orderId || !text(metadata.fulfillment_id) || document.format !== "pdf" || !["active","cancelled","unavailable"].includes(text(document.source_status)))) throw new CommerceError("Order document source is unavailable",502)
  const progress = document.progress == null ? null : object(document.progress)
  if (progress && (typeof progress.completed !== "number" || !Number.isFinite(progress.completed) || (progress.total !== undefined && (typeof progress.total !== "number" || !Number.isFinite(progress.total))))) throw new CommerceError("Document progress is unavailable",502)
  return {...(orderId !== undefined ? {source_status:document.source_status} : {}),id:document.id,filename:text(document.filename),format:text(document.format),status:document.status,created_at:text(document.created_at)||undefined,requested_at:text(document.requested_at)||null,progress:progress ? {completed:progress.completed,total:progress.total,phase:text(progress.phase)||undefined} : null,error_code:text(document.error_code)||null,metadata:{company_id:text(metadata.company_id)||undefined,order_id:text(metadata.order_id)||undefined,fulfillment_id:text(metadata.fulfillment_id)||undefined}}
}
function publicDocumentPage(response: Entity, orderId?: string) {
  if (!Array.isArray(response.documents) || !Number.isSafeInteger(response.count) || Number(response.count) < 0 || !Number.isSafeInteger(response.offset) || Number(response.offset) < 0 || !Number.isSafeInteger(response.limit) || Number(response.limit) < 1) throw new CommerceError("Document history is unavailable",502)
  return {documents:response.documents.map(value=>publicDocument(value,orderId)),count:response.count,offset:response.offset,limit:response.limit}
}
export const feature:ServerFeature={download,id:"documents",
 async earlyAction(ctx){const {action,input,scope,token,config,capabilities,fetchMedusa,companyApi}=ctx
  if (action === "orderDocuments" || action === "orderDocument") {
    if (!token) throw new CommerceError("Sign in to read Order documents",401)
    if (scope === "personal" || !capabilities?.documents?.installed || !capabilities.documents.read) throw new CommerceError("Company Order documents are unavailable",403)
    const orderId = identifier(input.orderId)
    const scoped = await companyApi(scope,"order",{orderId})
    if (object(scoped.order).id !== orderId) throw new CommerceError("This order is not part of the current workspace",403)
    let request
    try { request = documentRequest(scope,action,config,input) }
    catch (failure) { throw new CommerceError(failure instanceof Error ? failure.message : "Invalid Order document request",400) }
    const response = await fetchMedusa(request.path,request.method,request.body,request.query,{scope})
    return {result:action === "orderDocuments" ? {documentPage:publicDocumentPage(response,orderId)} : {document:publicDocument(response.document,orderId)}}
  }
 },
 async action(ctx){
 const {action,input,scope,business,customer,capabilities,config,fetchMedusa}=ctx
  if (["documents", "document", "generateLineSheet"].includes(action)) {
    const feature = capabilities?.documents
    if (!business || !customer || !feature?.installed || !feature.read) throw new CommerceError("Company documents are unavailable",403)
    if (action === "generateLineSheet" && !feature.canInitiate) throw new CommerceError("New catalogue exports are disabled",403)
    let request
    try { request = documentRequest(scope,action,config,input) }
    catch (failure) { throw new CommerceError(failure instanceof Error ? failure.message : "Invalid document request",400) }
    const response = await fetchMedusa(request.path,request.method,request.body,request.query,{scope})
    if (action === "documents") ctx.result= {documentPage:publicDocumentPage(response)}
    else ctx.result= {document:publicDocument(response.document)}
  }
 },
}
