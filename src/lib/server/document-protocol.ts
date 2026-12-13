import { documentPending } from "../company-documents.ts"
export { documentPending }
type Input = Record<string, unknown>
const identifier = (value: unknown) => {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(value)) throw new Error("Invalid document resource identifier")
  return value
}
export function documentRequest(companyId: string, operation: string, context: {region: string; channel: string}, input: Input = {}): {path: string; method: "GET" | "POST"; query: Record<string,string>; body?: Input} {
  if (companyId === "personal") throw new Error("Choose a Company workspace")
  if (["orderDocuments", "orderDocument", "downloadOrderDocument"].includes(operation)) {
    const base = `/store/b2b/companies/${identifier(companyId)}/orders/${identifier(input.orderId)}/documents`
    if (operation === "orderDocuments") {
      const offset = input.offset === undefined ? 0 : Number(input.offset)
      if (!Number.isSafeInteger(offset) || offset < 0) throw new Error("Invalid order document page")
      return {path:base,method:"GET",query:{limit:"10",offset:String(offset)}}
    }
    return {path:`${base}/${identifier(input.documentId)}${operation === "downloadOrderDocument" ? "/download" : ""}`,method:"GET",query:{}}
  }
  const base = `/store/b2b/companies/${identifier(companyId)}/documents`
  const query = {region_id: identifier(context.region), sales_channel_id: identifier(context.channel)}
  switch (operation) {
    case "documents": {
      const offset = input.offset === undefined ? 0 : Number(input.offset)
      if (!Number.isSafeInteger(offset) || offset < 0) throw new Error("Invalid document page")
      return {path:base,method:"GET",query:{...query,limit:"10",offset:String(offset)}}
    }
    case "document":
      return {path:`${base}/${identifier(input.documentId)}`,method:"GET",query}
    case "downloadDocument":
      return {path:`${base}/${identifier(input.documentId)}/download`,method:"GET",query}
    case "generateLineSheet":
      if (input.format !== "pdf" && input.format !== "xlsx") throw new Error("Choose PDF or Excel")
      if (typeof input.idempotency_key !== "string" || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(input.idempotency_key)) throw new Error("A stable request key is required")
      return {path:`${base}/line-sheet`,method:"POST",query,body:{format:input.format,idempotency_key:input.idempotency_key}}
    default: throw new Error("Unsupported document operation")
  }
}
