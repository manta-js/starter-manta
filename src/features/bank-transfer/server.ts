import type {ServerFeature, FeatureContext} from "@/features/server-context"
import {CommerceError, identifier, field} from "@/lib/server/commerce-guards"
import {object, array, text} from "@/lib/server/mapping"
import type {BankView} from "@/lib/extensions"
import {request} from "./protocol"
const api=(ctx:FeatureContext,operation:string,values:Record<string,unknown>={})=>{
 let resource;try{resource=request(ctx.scope,operation,values)}catch(error){throw new CommerceError(error instanceof Error?error.message:"Invalid feature request",400)}
 if(!resource)throw new CommerceError("Unsupported feature operation",400)
 return ctx.fetchMedusa(resource.path,resource.method,resource.body,resource.query,{scope:ctx.scope})
}
export const feature:ServerFeature={id:"bank-transfer",
 paymentMethods(response,authenticated){if(!authenticated)return [];return array(response.payment_providers).flatMap(provider=>typeof provider.id==="string"&&provider.id.startsWith("pp_bank-transfer_")?[{id:provider.id,label:"Bank transfer",kind:"bank" as const}]:[])},
 async preparePayment(ctx,cart,method){if(method.kind!=="bank")return false;await api(ctx,"bankSession",{cartId:cart.id,providerId:method.id});return true},
 async action(ctx){
 if(ctx.customer){const response=await ctx.fetchMedusa("/store/bank-transfer-settings");const capability=object(response.bank_transfer_capability);ctx.extensions.bankTransfer={installed:true,read:true,canInitiate:capability.available===true}}
 const {action,input,scope,business,customer,config,token,fetchMedusa,companyApi,getCart}=ctx
 const extensionApi=(operation:string,values:Record<string,unknown>={})=>api(ctx,operation,values)
  if(["uploadBankProof","bankOrder","downloadBankProof"].includes(action)){
    if(!customer||!ctx.extensions.bankTransfer?.read)throw new CommerceError("Authenticated Bank history is unavailable",403)
    const orderId=input.orderId===undefined?undefined:identifier(input.orderId)
    if(orderId){
      // Bind the generic Bank API to the UI workspace too. A Buyer may belong
      // to several Companies, but an action in A must not target an Order in B.
      const scoped=business?await companyApi(scope,"order",{orderId}):await fetchMedusa(`/store/orders/${orderId}`,"GET",undefined,{fields:"id"})
      if(object(scoped.order).id!==orderId)throw new CommerceError("This order is not part of the current workspace",403)
    }
    const cart=orderId?null:await getCart();if(!orderId&&!cart)throw new CommerceError("Cart is unavailable",404)
    if(action==="downloadBankProof"){
      const type=orderId?"orders":"carts",id=orderId??identifier(cart!.id),proofId=identifier(input.proofId)
      const response=await fetch(new URL(`/store/bank-transfers/${type}/${id}/proof/${proofId}/download`,config.backend),{headers:{"x-publishable-api-key":config.key,authorization:`Bearer ${token}`},cache:"no-store",signal:AbortSignal.timeout(30000)})
      if(!response.ok)throw new CommerceError("Proof download was refused",response.status)
      const bytes=Buffer.from(await response.arrayBuffer());if(bytes.length>5*1024*1024)throw new CommerceError("Proof download exceeds the allowed size",502)
      ctx.result={download:{content_base64:bytes.toString("base64"),mime_type:response.headers.get("content-type")||"application/octet-stream",filename:field(input.filename,"filename",180)}}
    }else if(action==="bankOrder")ctx.result={bank:await extensionApi("bankOrder",{orderId})}
    else{await extensionApi("uploadBankProof",{...input,orderId,cartId:cart?.id});ctx.result={proofSubmitted:true}}
  }
 },
 async snapshot(ctx){const {scope,customer,extensions,session,cart}=ctx
 const extensionApi=(operation:string,values:Record<string,unknown>={})=>api(ctx,operation,values)
 const availableMethods=extensions.paymentMethods
  const selectedBankProvider=availableMethods.some(method=>method.kind==="bank"&&method.id===session.reviews?.[scope]?.providerId)
  const activeBankSession=!!(cart&&array(object(cart.payment_collection).payment_sessions).some(s=>text(s.provider_id).startsWith("pp_bank-transfer_")&&!["canceled","error"].includes(text(s.status))))
  if(cart&&customer&&ctx.extensions.bankTransfer?.read&&(selectedBankProvider||activeBankSession))extensions.bank=await extensionApi("bankCart",{cartId:cart.id}) as BankView
 },
 request,
}
