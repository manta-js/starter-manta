import {request} from "./protocol"
import {parseOfferDelivery} from "./delivery"
import type {ServerFeature} from "@/features/server-context"
import {CommerceError, identifier} from "@/lib/server/commerce-guards"
import {object, array, text, mapNegotiation} from "@/lib/server/mapping"
import {listCompanyResourcePages} from "@/lib/server/company-resources"
function assertOrigin(record:Record<string,unknown>,quotation:boolean,salesProposals:boolean){if(record.origin==="customer"?!quotation:record.origin==="merchant"?!salesProposals:true)throw new CommerceError("This offer origin is absent from the storefront composition",404)}
export const feature:ServerFeature={request,id:"negotiation",
 async action(ctx){
 const {action,input,scope,business,companyApi,quotation,salesProposals}=ctx
  if (["readOfferDelivery","setOfferDelivery"].includes(action)) {
    if(!business||!salesProposals)throw new CommerceError("Select a Company workspace with Sales proposals",403)
    const record=object((await companyApi(scope,"negotiation",{negotiationId:identifier(input.id)})).proposition)
    if(record.origin!=="merchant"||record.delivery_deferred!==true)throw new CommerceError("Delivery checkout is unavailable for this offer",404)
    const response=await companyApi(scope,action==="readOfferDelivery"?"offerDelivery":"setOfferDelivery",{negotiationId:record.id,...(action==="setOfferDelivery"?{revision:input.revision,draftVersion:input.draftVersion,shippingAddressId:input.shippingAddressId,shippingOptionId:input.shippingOptionId,shippingOptionIds:input.shippingOptionIds}:{})})
    ctx.result={offerDelivery:parseOfferDelivery(response,{revision:Number(record.revision),draftOrderId:identifier(record.draft_order_id||object(record.draft_order).id)})}
  }
  if (action === "negotiationMessages") {
    if (!business) throw new CommerceError("Select a company workspace",403)
    const record=object((await companyApi(scope,"negotiation",{negotiationId:identifier(input.id)})).proposition);assertOrigin(record,quotation,salesProposals)
    const page = await companyApi(scope,"negotiationMessages",{negotiationId:identifier(input.id),offset:input.offset,limit:10})
    if (!Array.isArray(page.messages) || !Number.isSafeInteger(page.count) || !Number.isSafeInteger(page.offset) || !Number.isSafeInteger(page.limit)) throw new CommerceError("Message history is unavailable",502)
    ctx.result= {messages:page.messages,count:page.count,offset:page.offset,limit:page.limit}
  }
  if (["reviseNegotiation", "sendNegotiationMessage", "cancelNegotiation"].includes(action)) {
    if (!business) throw new CommerceError("Select a company workspace",403)
    const record = object((await companyApi(scope,"negotiation",{negotiationId:identifier(input.id)})).proposition)
    assertOrigin(record,quotation,salesProposals)
    if (!Number.isSafeInteger(input.revision) || input.revision !== record.revision) throw new CommerceError("This offer has changed. Refresh and review the current revision before sending again.",409)
    await companyApi(scope,action,{negotiationId:record.id,revision:input.revision,message:input.message})
    ctx.result= {recordId:record.id}
  }
  if(action==="placeOffer") {
    if(!business)throw new CommerceError("Select a company workspace",403)
    const record=object((await companyApi(scope,"negotiation",{negotiationId:identifier(input.id)})).proposition);assertOrigin(record,quotation,salesProposals)
    if(!Number.isSafeInteger(input.revision)||input.revision!==record.revision)throw new CommerceError("This offer has changed. Refresh and review it before placing an order.",409)
    // Legacy Company Payment Options has a separate provider UI contract. This
    // starter never guesses a payment choice or submits provider data for it.
    const draftId=identifier(record.draft_order_id||object(record.draft_order).id),nativePlacement=object(record.placement),finalizing=nativePlacement.finalization_available===true&&nativePlacement.resume_available===true&&nativePlacement.order_id===draftId&&["converted","committed"].includes(text(nativePlacement.state))
    if(!finalizing&&record.origin==="merchant"&&record.delivery_deferred===true){
      const delivery=await companyApi(scope,"offerDelivery",{negotiationId:record.id})
      if(delivery.ready!==true||delivery.revision!==record.revision)throw new CommerceError("Review the current delivery before placing this purchase",409)
    }
    if(!finalizing&&Array.isArray(record.payment_options)&&record.payment_options.length)throw new CommerceError("Open this offer in your configured Company payment flow to place it.",409)
    const response=await companyApi(scope,"placeNegotiation",{negotiationId:record.id,revision:record.revision})
    const proposition=object(response.proposition),placed=object(response.order)
    if(proposition.id!==record.id||proposition.draft_order_id!==draftId)throw new CommerceError("The purchase response does not match this offer. Refresh before trying again.",502)
    if(placed.id){
      if(placed.id!==draftId||proposition.id!==record.id||proposition.status!=="confirmed"||proposition.order_id!==placed.id)throw new CommerceError("Order placement could not be verified. Refresh before trying again.",502)
      ctx.result={orderId:placed.id}
    }else{
      const placement=object(response.placement)
      if(response.order!==null||!["requires_action","pending","reconciliation_required"].includes(text(placement.state))||typeof placement.resume_available!=="boolean"||typeof placement.requires_action!=="boolean")throw new CommerceError("Order placement could not be confirmed. Refresh before trying again.",502)
      ctx.result={pending:true,placement:{state:placement.state,resumeAvailable:placement.resume_available,requiresAction:placement.requires_action}}
    }
  }
  if(action==="updateRecord") {
    if(!business)throw new CommerceError("Select a company workspace",403)
    const record=object((await companyApi(scope,"negotiation",{negotiationId:identifier(input.id)})).proposition);assertOrigin(record,quotation,salesProposals)
    if(record.status!=="published" || record.expired || record.order_id)throw new CommerceError("This offer is no longer available for acceptance",409)
    if(!Number.isSafeInteger(input.revision) || input.revision!==record.revision)throw new CommerceError("This offer has changed. Refresh and review it before deciding.",409)
    const accept=["accepted","Accepted"].includes(text(input.status))
    if(!accept&&!["declined","Declined"].includes(text(input.status)))throw new CommerceError("Unsupported commercial action")
    if(accept&&record.origin==="merchant"&&record.delivery_deferred===true){
      const delivery=await companyApi(scope,"offerDelivery",{negotiationId:record.id})
      if(delivery.ready!==true||delivery.revision!==record.revision||!Number.isSafeInteger(input.draftVersion)||input.draftVersion!==delivery.draft_version)throw new CommerceError("Review the current delivery and final total before accepting this offer",409)
    }
    const response=await companyApi(scope,accept?"acceptNegotiation":"rejectNegotiation",{negotiationId:record.id,revision:record.revision,message:input.message,...(accept&&record.origin==="merchant"&&record.delivery_deferred===true?{draftVersion:input.draftVersion}:{})});const proposition=object(response.proposition);ctx.result={recordId:record.id,orderId:proposition.order_id||object(response.order).id}
  }
 },
 async snapshot(ctx){const {scope,business,companyApi,products,quotation,salesProposals,commercialRecords}=ctx
    if(business&&(quotation||salesProposals)) {const records=await listCompanyResourcePages(async(offset,limit)=>{const response=await companyApi(scope,"negotiations",{offset,limit});return {rows:array(response.propositions),count:Number(response.count)}});commercialRecords.push(...records.filter(record=>record.origin==="customer"?quotation:record.origin==="merchant"?salesProposals:false).map(r=>mapNegotiation(r,scope,products)))} },
}
