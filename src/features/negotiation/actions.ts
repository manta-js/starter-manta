"use client"
import {toast} from "sonner"
import type {OfferDelivery} from "./delivery"
import type {ClientActionContext} from "@/features/client-context"
import type {CommercialRecord, CommercialMessagePage} from "@/lib/data"
export function createActions(context:ClientActionContext){
 const {call,mutate,getScope,current,company,go,href,refresh,safe}=context
  const updateRecord = async (id: string, status: "Accepted" | "Declined", delivery?:OfferDelivery|null) => safe(async () => {
    const requestedScope = getScope()
    const record = current?.commercial.find((item) => item.id === id)
    if (!record || !Number.isSafeInteger(record.revision)) throw new Error("Refresh this offer before responding.")
    await mutate("updateRecord", { id, status, revision: record.revision, ...(status==="Accepted"&&record.deliveryDeferred?{draftVersion:delivery?.draftVersion}:{}) })
    if (requestedScope !== getScope()) return
    toast.success(status === "Accepted" ? "Offer accepted. Order placement is a separate step." : "Offer declined.")
  })
  const prepareOffer = async (record: CommercialRecord) => safe(async () => {
    if (record.company !== company?.id || !record.orderId) throw new Error("No confirmed order is available for this agreement.")
    go(href(`/orders/${encodeURIComponent(record.orderId)}`))
  })
 return {
    updateRecord, prepareOffer,
    readOfferDelivery:async(id:string):Promise<OfferDelivery>=>{
      const requestedScope=getScope(),reply=await call("readOfferDelivery",requestedScope,{id})
      if(requestedScope!==getScope())throw new Error("The Company workspace has changed")
      if(!reply.result?.offerDelivery)throw new Error("Delivery checkout is unavailable")
      return reply.result.offerDelivery
    },
    setOfferDelivery:async(id:string,observed:OfferDelivery,selection:{shippingAddressId?:string;shippingOptionId?:string;shippingOptionIds?:string[]}):Promise<OfferDelivery>=>{
      const requestedScope=getScope(),reply=await mutate("setOfferDelivery",{id,revision:observed.revision,draftVersion:observed.draftVersion,...selection})
      if(requestedScope!==getScope())throw new Error("The Company workspace has changed")
      if(!reply.result?.offerDelivery)throw new Error("Delivery could not be confirmed. Refresh before trying again.")
      return reply.result.offerDelivery
    },
    readNegotiationMessages: async (id: string, offset = 0): Promise<CommercialMessagePage> => {
      const requestedScope = getScope()
      const page = (await call("negotiationMessages", requestedScope, {id,offset})).result
      if (requestedScope !== getScope()) throw new Error("The company workspace has changed")
      if (!page?.messages || page.count === undefined || page.offset === undefined || page.limit === undefined) throw new Error("Message history is unavailable")
      return {messages:page.messages,count:page.count,offset:page.offset,limit:page.limit}
    },
    respondNegotiation: async (id: string, operation: "reviseNegotiation" | "sendNegotiationMessage" | "cancelNegotiation", observedRevision: number, message?: string) => {
      try { await mutate(operation, {id, revision: observedRevision, ...(message?.trim() ? {message:message.trim()} : {})}) }
      catch (failure) { await refresh().catch(() => {}); throw failure }
    },
    placeOffer:async(id:string,revision:number)=>{
      const requestedScope=getScope(),reply=await mutate("placeOffer",{id,revision})
      if(getScope()!==requestedScope)throw new Error("Your workspace changed. Open the purchase in the current Company.")
      if(reply.result?.orderId)go(href(`/orders/${encodeURIComponent(reply.result.orderId)}`))
      return reply.result
    },
 }
}
