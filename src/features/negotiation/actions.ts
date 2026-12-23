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
    setOfferDelivery:async(id:string,observed:OfferDelivery,selection:{shippingAddressId?:string;shippingPhone?:string;shippingOptionId?:string;shippingOptionIds?:string[]}):Promise<OfferDelivery>=>{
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
    respondNegotiation: async (id: string, operation: "reviseNegotiation" | "cancelNegotiation", observedRevision: number, message?: string) => {
      try { await mutate(operation, {id, revision: observedRevision, ...(message?.trim() ? {message:message.trim()} : {})}) }
      catch (failure) { await refresh().catch(() => {}); throw failure }
    },
    placeOffer:async(id:string,revision:number,review?:{delivery:OfferDelivery|null;total:number},providerId?:string,confirmCard?:import("@/components/stripe-card").ConfirmCard)=>{
      const requestedScope=getScope()
      if(review){
        if(review.total>0&&providerId!=="pp_system_default"&&!(providerId==="pp_stripe_stripe"&&confirmCard&&current?.extensions?.paymentMethods.some(m=>m.id===providerId&&m.kind==="stripe")))throw new Error("Choose an available payment method before ordering.")
        const original=current?.commercial.find(r=>r.id===id)
        const delivery=review.delivery
        if(!original||original.company!==requestedScope||original.revision!==revision||!original.allowedActions?.includes("accept")||original.paymentOptions?.length||
          (original.deliveryDeferred? !delivery?.ready||delivery.revision!==revision||delivery.orderId!==original.draftOrderId||delivery.total!==review.total : original.total!==review.total))
          throw new Error("The proposal has changed. Check the latest total before ordering.")
        const reply=await mutate("updateRecord",{id,status:"Accepted",revision,...(original.deliveryDeferred?{draftVersion:delivery?.draftVersion}:{})})
        const accepted=reply.snapshot.commercial.find(r=>r.id===id)
        if(getScope()!==requestedScope||accepted?.company!==requestedScope||accepted.revision!==revision||!accepted.acceptance?.id||accepted.acceptance.revision!==revision||accepted.draftOrderId!==original.draftOrderId||accepted.status!=="Accepted"||accepted.orderId||
           (accepted.acceptedTotal??accepted.total)!==review.total||accepted.paymentOptions?.length||!accepted.placementActions?.includes("place")||
           (accepted.placement&&!["none","not_started"].includes(accepted.placement.state)))
          throw new Error("Check this proposal again before placing your order. Its terms or ordering permissions have changed.")
      }
      let reply=await mutate("placeOffer",{id,revision,providerId})
      if(reply.result?.stripeClientSecret){
        if(!confirmCard||providerId!=="pp_stripe_stripe"||getScope()!==requestedScope)throw new Error("Review the payment method again.")
        await confirmCard(reply.result.stripeClientSecret)
        if(getScope()!==requestedScope)throw new Error("Workspace changed. Check your orders.")
        reply=await mutate("placeOffer",{id,revision,providerId,stripeConfirmed:true})
      }
      if(getScope()!==requestedScope)throw new Error("Your workspace changed. Open the purchase in the current Company.")
      if(reply.result?.orderId)go(href(`/orders/${encodeURIComponent(reply.result.orderId)}`))
      return reply.result
    },
 }
}
