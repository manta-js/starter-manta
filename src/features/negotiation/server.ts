import {stripeSecret} from "@/lib/server/stripe-session"
import {request} from "./protocol"
import {parseOfferDelivery} from "./delivery"
import type {ServerFeature} from "@/features/server-context"
import {CommerceError, identifier} from "@/lib/server/commerce-guards"
import {object, array, text, mapNegotiation} from "@/lib/server/mapping"
import {listCompanyResourcePages} from "@/lib/server/company-resources"
function assertOrigin(record:Record<string,unknown>,salesProposals:boolean){if(record.origin==="customer"?!salesProposals:record.origin==="merchant"?!salesProposals:true)throw new CommerceError("This offer origin is absent from the storefront composition",404)}
export const feature:ServerFeature={request,id:"negotiation",
 async action(ctx){
 const flags=ctx.capabilities?.extensions?.sales_proposals
 if ((["negotiationMessages"].includes(ctx.action)&&!flags?.messages) ||
     (ctx.action==="reviseNegotiation"&&!flags?.changes)) throw new CommerceError("This action is unavailable",404)
 const {action,input,scope,business,companyApi,salesProposals}=ctx
  if (["readOfferDelivery","setOfferDelivery"].includes(action)) {
    if(!business||!salesProposals)throw new CommerceError("Select a Company workspace with Sales proposals",403)
    const record=object((await companyApi(scope,"negotiation",{negotiationId:identifier(input.id)})).sales_proposal)
    assertOrigin(record,salesProposals)
    if(record.delivery_deferred!==true)throw new CommerceError("Delivery checkout is unavailable for this offer",404)
    const response=await companyApi(scope,action==="readOfferDelivery"?"offerDelivery":"setOfferDelivery",{negotiationId:record.id,...(action==="setOfferDelivery"?{revision:input.revision,draftVersion:input.draftVersion,shippingAddressId:input.shippingAddressId,shippingPhone:input.shippingPhone,shippingOptionId:input.shippingOptionId,shippingOptionIds:input.shippingOptionIds}:{})})
    ctx.result={offerDelivery:parseOfferDelivery(response,{revision:Number(record.revision),draftOrderId:identifier(record.draft_order_id||object(record.draft_order).id)})}
  }
  if (action === "negotiationMessages") {
    if (!business) throw new CommerceError("Select a company workspace",403)
    const record=object((await companyApi(scope,"negotiation",{negotiationId:identifier(input.id)})).sales_proposal);assertOrigin(record,salesProposals)
    const page = await companyApi(scope,"negotiationMessages",{negotiationId:identifier(input.id),offset:input.offset,limit:10})
    if (!Array.isArray(page.messages) || !Number.isSafeInteger(page.count) || !Number.isSafeInteger(page.offset) || !Number.isSafeInteger(page.limit)) throw new CommerceError("Message history is unavailable",502)
    ctx.result= {messages:page.messages,count:page.count,offset:page.offset,limit:page.limit}
  }
  if (["reviseNegotiation", "cancelNegotiation"].includes(action)) {
    if (!business) throw new CommerceError("Select a company workspace",403)
    const record = object((await companyApi(scope,"negotiation",{negotiationId:identifier(input.id)})).sales_proposal)
    assertOrigin(record,salesProposals)
    if (!Number.isSafeInteger(input.revision) || input.revision !== record.revision) throw new CommerceError("This offer has changed. Refresh and review the current revision before sending again.",409)
    await companyApi(scope,action,{negotiationId:record.id,revision:input.revision,message:input.message})
    ctx.result= {recordId:record.id}
  }
  if(action==="placeOffer") {
    if(!business)throw new CommerceError("Select a company workspace",403)
    const record=object((await companyApi(scope,"negotiation",{negotiationId:identifier(input.id)})).sales_proposal);assertOrigin(record,salesProposals)
    if(!Number.isSafeInteger(input.revision)||input.revision!==record.revision)throw new CommerceError("This offer has changed. Refresh and review it before placing an order.",409)
    // Legacy Company Payment Options has a separate provider UI contract. This
    // starter never guesses a payment choice or submits provider data for it.
    const draftId=identifier(record.draft_order_id||object(record.draft_order).id),nativePlacement=object(record.placement),finalizing=nativePlacement.finalization_available===true&&nativePlacement.resume_available===true&&nativePlacement.order_id===draftId&&["converted","committed"].includes(text(nativePlacement.state))
    if(input.stripeConfirmed===true&&input.providerId==="pp_stripe_stripe"&&record.status==="confirmed"&&record.order_id===draftId){
      // A verified webhook may have committed the same purchase during 3DS.
      ctx.result={orderId:draftId}
      return
    }
    if(!finalizing&&record.delivery_deferred===true){
      const delivery=await companyApi(scope,"offerDelivery",{negotiationId:record.id})
      if(delivery.ready!==true||delivery.revision!==record.revision)throw new CommerceError("Review the current delivery before placing this purchase",409)
    }
    if(!finalizing&&Array.isArray(record.payment_options)&&record.payment_options.length)throw new CommerceError("Open this offer in your configured Company payment flow to place it.",409)
    const due=Number(object(object(record.commercial_acceptance).snapshot).total??object(record.draft_order).total)
    if(!finalizing&&(!Number.isFinite(due)||due<0))throw new CommerceError("The order total is unavailable.",409)
    const providerId=finalizing||due===0?undefined:input.providerId
    if(!finalizing&&due>0&&!ctx.extensions.paymentMethods.some(method=>method.id===providerId&&((method.kind==="test"&&providerId==="pp_system_default")||(method.kind==="stripe"&&providerId==="pp_stripe_stripe"))))
      throw new CommerceError("Choose an available payment method before ordering.",409)
    const response=await companyApi(scope,"placeNegotiation",{negotiationId:record.id,revision:record.revision,providerId,stripeConfirmed:input.stripeConfirmed===true})
    const proposition=object(response.sales_proposal),placed=object(response.order)
    if(proposition.id!==record.id||proposition.draft_order_id!==draftId)throw new CommerceError("The purchase response does not match this offer. Refresh before trying again.",502)
    if(response.payment_session&&providerId==="pp_stripe_stripe"&&!placed.id){
      const secret=stripeSecret(response.payment_session)
      if(!secret||input.stripeConfirmed===true)throw new CommerceError("Check your latest card payment before retrying.",409)
      ctx.result={pending:true,stripeClientSecret:secret}
    }else if(placed.id){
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
    const record=object((await companyApi(scope,"negotiation",{negotiationId:identifier(input.id)})).sales_proposal);assertOrigin(record,salesProposals)
    if(record.status!=="published" || record.expired || record.order_id)throw new CommerceError("This offer is no longer available for acceptance",409)
    if(!Number.isSafeInteger(input.revision) || input.revision!==record.revision)throw new CommerceError("This offer has changed. Refresh and review it before deciding.",409)
    const accept=["accepted","Accepted"].includes(text(input.status))
    if(!accept&&!["declined","Declined"].includes(text(input.status)))throw new CommerceError("Unsupported commercial action")
    if(accept&&record.delivery_deferred===true){
      const delivery=await companyApi(scope,"offerDelivery",{negotiationId:record.id})
      if(delivery.ready!==true||delivery.revision!==record.revision||!Number.isSafeInteger(input.draftVersion)||input.draftVersion!==delivery.draft_version)throw new CommerceError("Review the current delivery and final total before accepting this offer",409)
    }
    const response=await companyApi(scope,accept?"acceptNegotiation":"rejectNegotiation",{negotiationId:record.id,revision:record.revision,message:input.message,...(accept&&record.delivery_deferred===true?{draftVersion:input.draftVersion}:{})});const proposition=object(response.sales_proposal);ctx.result={recordId:record.id,orderId:proposition.order_id||object(response.order).id}
  }
 },
 async snapshot(ctx){const {scope,business,companyApi,products,salesProposals,commercialRecords}=ctx
    if(business&&salesProposals) {const records=await listCompanyResourcePages(async(offset,limit)=>{const response=await companyApi(scope,"negotiations",{offset,limit});return {rows:array(response.sales_proposals),count:Number(response.count)}});commercialRecords.push(...records.filter(record=>record.origin==="customer"||record.origin==="merchant").map(r=>{
      const offer=mapNegotiation(r,scope,products)
      const flags=ctx.capabilities?.extensions?.sales_proposals
      const conversationActions=offer.conversationActions?.filter(action=>{
        if(action==="reviseNegotiation")return flags?.changes
        return true
      })
      return {...offer,conversationActions,messagesEnabled:flags?.messages===true}
    }))} },
}
