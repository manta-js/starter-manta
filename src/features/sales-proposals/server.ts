import {request} from "./protocol"
import type {ServerFeature} from "@/features/server-context"
import {CommerceError} from "@/lib/server/commerce-guards"
import {object,text} from "@/lib/server/mapping"

export const feature:ServerFeature={request,id:"sales-proposals",
 async action({action,business,quoteRequests,assistance,input,scope,getCart,companyApi,session,save}){
   if(action!=="requestQuote")return
   if(!business||!(input.intent==="quote"?quoteRequests:input.intent==="assistance"&&assistance))throw new CommerceError("This request is unavailable",403)
   if(input.lines!==undefined)throw new CommerceError("Use your current business cart")
   const cart=await getCart()
   if(!cart)throw new CommerceError("Add products before requesting an offer")
   const preview=await companyApi(scope,"requestPreview",{cartId:cart.id})
   if(!preview.eligible||preview.cart_id!==cart.id)throw new CommerceError("The cart is unavailable for transfer.",409)
   const result=await companyApi(scope,"requestQuote",{cartId:cart.id,key:input.key,intent:input.intent,fingerprint:preview.fingerprint,message:[text(input.title),text(input.message)].filter(Boolean).join("\n")})
   const pointer=object(result.cart_pointer)
   if(pointer.action==="compare_and_clear"&&pointer.cart_id===cart.id&&session.carts[scope]===cart.id){
     delete session.carts[scope]
     if(session.reviews)delete session.reviews[scope]
     save()
   }
   if(object(result.transfer).status!=="completed")throw new CommerceError("Check your cart and offers before trying again.",409)
 },
}
