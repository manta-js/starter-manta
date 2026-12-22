import type {ServerFeature, FeatureContext} from "@/features/server-context"
import {CommerceError, identifier} from "@/lib/server/commerce-guards"
import {object, array} from "@/lib/server/mapping"
import type {CreditView} from "@/lib/extensions"
import {request} from "./protocol"
const api=(ctx:FeatureContext,operation:string,values:Record<string,unknown>={})=>{
 let resource;try{resource=request(ctx.scope,operation,values)}catch(error){throw new CommerceError(error instanceof Error?error.message:"Invalid feature request",400)}
 if(!resource)throw new CommerceError("Unsupported feature operation",400)
 return ctx.fetchMedusa(resource.path,resource.method,resource.body,resource.query,{scope:ctx.scope})
}
export const feature:ServerFeature={id:"company-credit",
 async action(ctx){
 const {action,input,scope,business,capabilities,session,save,getCart}=ctx
 const extensionApi=(operation:string,values:Record<string,unknown>={})=>api(ctx,operation,values)
  if(["applyCredit","removeCredit"].includes(action)){
    if(!business||!capabilities?.companyCredit?.read)throw new CommerceError("Company credit is unavailable",403)
    if(action==="applyCredit"&&!capabilities.companyCredit.canInitiate)throw new CommerceError("New Company credit selection is disabled",403)
    const cart=await getCart();if(!cart)throw new CommerceError("Cart is unavailable",404)
    if(input.amount!==undefined&&(!Number.isFinite(Number(input.amount))||Number(input.amount)<=0))throw new CommerceError("Check credit amount")
    await extensionApi(action,{cartId:cart.id,...(input.amount===undefined?{}:{amount:Number(input.amount)})})
    if(session.reviews)delete session.reviews[scope];save()
  }
  if(action==="creditHistory"){
    if(!business||!capabilities?.companyCredit?.read)throw new CommerceError("Company credit history is unavailable",403)
    const accounts=await extensionApi("creditAccounts")
    if(accounts.history_available!==true)throw new CommerceError("Company credit movement history is not available on this backend yet",503)
    const history=await extensionApi("creditHistory",{accountId:identifier(input.accountId),offset:input.offset})
    if(!Array.isArray(history.company_credit_transactions))throw new CommerceError("Invalid Company credit history response",502)
    ctx.result={creditHistory:history}
  }
 },
 async snapshot(ctx){const {business,capabilities,extensions,cart}=ctx
 const extensionApi=(operation:string,values:Record<string,unknown>={})=>api(ctx,operation,values)
  if(business&&capabilities?.companyCredit?.read){const accounts=await extensionApi("creditAccounts");if(!Array.isArray(accounts.company_credit_accounts))throw new CommerceError("Company credit accounts are unavailable",502);extensions.credit={historyAvailable:accounts.history_available===true,enabled:accounts.enabled===undefined?capabilities.companyCredit.canInitiate:accounts.enabled===true,accounts:array(accounts.company_credit_accounts) as CreditView["accounts"],...(cart?{cart:object(await extensionApi("creditCart",{cartId:cart.id})).company_credit as CreditView["cart"]}:{})}}
 },
 request,
}
