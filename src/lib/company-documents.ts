export type CompanyDocument = {
  id: string
  filename: string
  format: string
  status: "queued" | "running" | "uploading" | "ready" | "failed" | "cancelled"
  created_at?: string
  requested_at?: string | null
  progress?: {completed: number; total?: number; phase?: string} | null
  error_code?: string | null
  source_status?: "active" | "cancelled" | "unavailable"
  metadata?: {company_id?: string; order_id?: string; fulfillment_id?: string}
}
export type CompanyDocumentPage = {documents: CompanyDocument[]; count: number; limit: number; offset: number}
export type LineSheetAttempt = {format: "pdf" | "xlsx"; key: string; documentId?: string}
export function documentPending(status: string): boolean {
  return ["queued", "running", "uploading"].includes(status)
}

export function orderDocumentSourceLabel(status?: string): string {
 if(status === "active") return "Source fulfillment active"
 if(status === "cancelled") return "Source fulfillment cancelled — historical document"
 if(status === "unavailable") return "Source fulfillment unavailable — historical document"
 return "Source status unavailable"
}
