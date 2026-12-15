import {request} from "./protocol"
import type {ServerFeature} from "@/features/server-context"
import {CommerceError} from "@/lib/server/commerce-guards"
import {object, array, text, mapAddress} from "@/lib/server/mapping"
export const feature:ServerFeature={request,id:"quotation",
 async action(ctx){
 const {action,input,scope,business,customer,companyApi,getCart,prepareCart,quoteRequests}=ctx
  if(action==="requestQuote") {
    if(!business||!quoteRequests)throw new CommerceError("Quote requests are unavailable",403)
    if(input.lines!==undefined)throw new CommerceError("Request a quote from the current business cart")
    const cart=await getCart();if(!cart)throw new CommerceError("Add products before requesting a quote")
    const addresses=array((await companyApi(scope,"addresses",{limit:100})).addresses),address=addresses.find(a=>a.kind==="shipping")||addresses[0]
    if(!address)throw new CommerceError("Save a company delivery address before requesting a quote")
    const values={...mapAddress(address),address:address.address_1,email:customer?.email,name:[text(address.first_name),text(address.last_name)].join(" ").trim()||`${customer?.firstName} ${customer?.lastName}`,phone:text(address.phone)||customer?.phone}
    await prepareCart(cart,values)
    const quote=await companyApi(scope,"requestQuote",{cartId:cart.id,message:[text(input.title),text(input.message)].filter(Boolean).join("\n")});ctx.result={recordId:object(quote.proposition).id}
  }
 },
}
