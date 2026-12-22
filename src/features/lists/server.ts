import type {Entity} from "@/lib/server/mapping"
import {composition} from "@manta/manifest"
import type {ServerFeature, FetchMedusa} from "@/features/server-context"
import {CommerceError, identifier} from "@/lib/server/commerce-guards"
import {object, text} from "@/lib/server/mapping"
import {cartLineIntentId, cartLineIntentStatus} from "@/lib/server/cart-line-intent"
import {listRequest} from "@/lib/server/lists-protocol"
import {assertListsSelection, assertListResource, assertListPage} from "./selection"
const resourceOperations=new Set(["detail","rename","delete","copy","addItem","updateItem","removeItem"])
function api(scope:string,fetchMedusa:FetchMedusa){return async(operation:string,values:Entity={})=>{
 let request;try{request=listRequest(scope,operation,values)}catch(error){throw new CommerceError(error instanceof Error?error.message:"Check list request",400)}
 return fetchMedusa(request.path,request.method,request.body,request.query,{scope})
}}
export const feature:ServerFeature={id:"lists",
 preflight(action,scope,input){
  if(action==="lists"){const operation=text(input.operation);if(operation==="cart")throw new CommerceError("Use the current cart transfer action");assertListsSelection(scope,operation)}
  if(action==="listCart")assertListsSelection(scope,"cart")
 },
 async readAction({action,input,scope,customer,capabilities,fetchMedusa}){
  if(action!=="lists")return
  if(!customer||!capabilities?.lists?.read)throw new CommerceError("Saved lists are unavailable",customer?403:401)
  const operation=text(input.operation),values=object(input.values)
  assertListsSelection(scope,operation)
  if(operation==="cart")throw new CommerceError("Use the current cart transfer action")
  const listsApi=api(scope,fetchMedusa)
  if(resourceOperations.has(operation)){
   const detail=await listsApi("detail",{listId:values.listId})
   assertListResource(scope,operation,detail,values.listId)
   if(operation==="detail")return {result:{payload:detail}}
  }
  const payload=await listsApi(operation,values)
  if(operation==="index"||operation==="templates")assertListPage(scope,operation,payload)
  return {result:{payload}}
 },
 async action(ctx){
  const {action,input,scope,customer,capabilities,extensions,session,save,fetchMedusa,getCart,makeCart}=ctx
  if(action!=="listCart")return
  assertListsSelection(scope,"cart")
  if(!customer||!capabilities?.lists?.read)throw new CommerceError("Saved lists are unavailable",customer?403:401)
  if(extensions.productRuleError)throw new CommerceError(extensions.productRuleError,502)
  let intentId:string
  try{intentId=cartLineIntentId(input.intentId)}catch{throw new CommerceError("Invalid list transfer intent",400)}
  const listsApi=api(scope,fetchMedusa)
  const detail=await listsApi("detail",{listId:input.listId})
  assertListResource(scope,"cart",detail,input.listId)
  // Classify the authorized source before creating or changing any native Cart.
  const cart=await getCart()||await makeCart()
  const confirmation=await listsApi("cart",{listId:input.listId,itemIds:input.itemIds,cartId:cart.id,intentId})
  let status:"pending"|"completed"
  try{status=cartLineIntentStatus(confirmation,intentId,identifier(cart.id))}
  catch{throw new CommerceError("Medusa returned an invalid list transfer confirmation. Refresh before trying again.",502)}
  if(status==="pending")throw new CommerceError("Your list transfer could not be confirmed. Refresh the cart before trying again.",409)
  if(session.reviews)delete session.reviews[scope];save()
  ctx.result={listTransferred:true}
 },
 async snapshot({capabilities,extensions}){
  if(capabilities?.lists?.installed)extensions.listSettings={enabled:true,personal_enabled:composition.lists.personal,company_enabled:composition.lists.company,templates_enabled:composition.lists.templates}
 },
}
