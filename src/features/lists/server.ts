import type {Entity} from "@/lib/server/mapping"
import {composition} from "@manta/manifest"
import type {ServerFeature} from "@/features/server-context"
import {CommerceError, identifier} from "@/lib/server/commerce-guards"
import {object, text} from "@/lib/server/mapping"
import {cartLineIntentId, cartLineIntentStatus} from "@/lib/server/cart-line-intent"
import {listRequest} from "@/lib/server/lists-protocol"
export const feature:ServerFeature={id:"lists",
 async readAction(ctx){const {action,input,scope,customer,capabilities,fetchMedusa}=ctx
const listsApi=async(operation:string,values:Entity={})=>{let request;try{request=listRequest(scope,operation,values)}catch(error){throw new CommerceError(error instanceof Error?error.message:"Check list request")};return fetchMedusa(request.path,request.method,request.body,request.query)}
  if(action==="lists") {
    if(!customer||!capabilities?.lists?.read)throw new CommerceError("Saved lists are unavailable",customer?403:401)
    const operation=text(input.operation)
    if(operation==="cart")throw new CommerceError("Use the current cart transfer action")
    return {result:{payload:await listsApi(operation,object(input.values))}}
  }
 },
 async action(ctx){
 const {action,input,scope,customer,capabilities,extensions,session,save,fetchMedusa,getCart,makeCart}=ctx
const listsApi=async(operation:string,values:Entity={})=>{let request;try{request=listRequest(scope,operation,values)}catch(error){throw new CommerceError(error instanceof Error?error.message:"Check list request")};return fetchMedusa(request.path,request.method,request.body,request.query)}
  if(action==="listCart") {
    if(!customer||!capabilities?.lists?.read)throw new CommerceError("Saved lists are unavailable",customer?403:401)
    if(extensions.productRuleError)throw new CommerceError(extensions.productRuleError,502)
    let intentId:string
    try{intentId=cartLineIntentId(input.intentId)}catch{throw new CommerceError("Invalid list transfer intent",400)}
    const cart=await getCart()||await makeCart()
    const confirmation=await listsApi("cart",{listId:input.listId,itemIds:input.itemIds,cartId:cart.id,intentId})
    let status:"pending"|"completed"
    try{status=cartLineIntentStatus(confirmation,intentId,identifier(cart.id))}
    catch{throw new CommerceError("Medusa returned an invalid list transfer confirmation. Refresh before trying again.",502)}
    if(status==="pending")throw new CommerceError("Your list transfer could not be confirmed. Refresh the cart before trying again.",409)
    if(session.reviews)delete session.reviews[scope];save()
    ctx.result={listTransferred:true}
  }
 },
 async snapshot(ctx){const {capabilities,extensions}=ctx
  if(capabilities?.lists?.installed)extensions.listSettings={enabled:true,personal_enabled:composition.lists.personal,company_enabled:composition.lists.company,templates_enabled:composition.lists.templates}
 },
}
