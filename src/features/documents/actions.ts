"use client"
import type {ClientActionContext} from "@/features/client-context"
import type {CompanyDocument, CompanyDocumentPage} from "@/lib/company-documents"
export function createActions(context:ClientActionContext){
 const {call,mutate,getScope,refresh}=context
 return {
    readOrderDocuments: async (orderId: string, offset = 0): Promise<CompanyDocumentPage> => {
      const requestedScope = getScope()
      const result = (await call("orderDocuments",requestedScope,{orderId,offset})).result
      if (requestedScope !== getScope()) throw new Error("The company workspace has changed")
      if (!result?.documentPage) throw new Error("Order documents unavailable")
      return result.documentPage
    },
    readOrderDocument: async (orderId: string, documentId: string): Promise<CompanyDocument> => {
      const requestedScope = getScope()
      const result = (await call("orderDocument",requestedScope,{orderId,documentId})).result
      if (requestedScope !== getScope()) throw new Error("The company workspace has changed")
      if (!result?.document) throw new Error("Order document unavailable")
      return result.document
    },
    readCompanyDocuments: async (offset = 0): Promise<CompanyDocumentPage> => {
      const requestedScope = getScope()
      const result = (await call("documents",requestedScope,{offset})).result
      if (requestedScope !== getScope()) throw new Error("The company workspace has changed")
      if (!result?.documentPage) throw new Error("Document history is unavailable")
      return result.documentPage
    },
    readCompanyDocument: async (documentId: string): Promise<CompanyDocument> => {
      const requestedScope = getScope()
      const result = (await call("document",requestedScope,{documentId})).result
      if (requestedScope !== getScope()) throw new Error("The company workspace has changed")
      if (!result?.document) throw new Error("Document status is unavailable")
      return result.document
    },
    generateLineSheet: async (format: "pdf" | "xlsx", idempotency_key: string): Promise<CompanyDocument> => {
      const requestedScope = getScope()
      try {
        const result = (await mutate("generateLineSheet",{format,idempotency_key})).result
        if (requestedScope !== getScope()) throw new Error("The company workspace has changed")
        if (!result?.document) throw new Error("The export request could not be confirmed. Retry with the same request key.")
        return result.document
      } catch (failure) {await refresh().catch(() => {});throw failure}
    },
 }
}
