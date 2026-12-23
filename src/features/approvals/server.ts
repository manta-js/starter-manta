import type {Entity} from "@/lib/server/mapping"
import type {ServerFeature} from "@/features/server-context"
import {CommerceError, identifier} from "@/lib/server/commerce-guards"
import {object, text} from "@/lib/server/mapping"
import {checkoutFingerprint} from "@/lib/server/checkout-review"
import {approvalRequest, readCartApproval, readDraftApproval} from "@/lib/server/approval-protocol"
export const feature:ServerFeature={id:"approvals",
 async readAction(ctx){const {action,input,scope,business,customer,capabilities,fetchMedusa}=ctx
const approvalApi=async(operation:string,values:Entity={})=>{let request;try{request=approvalRequest(scope,operation,values)}catch(error){throw new CommerceError(error instanceof Error?error.message:"Check approval request")};return fetchMedusa(request.path,request.method,request.body,request.query,{scope})}
  if(action==="approval") {
    if(!business||!customer||!capabilities?.approvals?.read)throw new CommerceError("Company approvals are unavailable",customer?403:401)
    const operation=text(input.operation)
    if(operation==="request"||operation==="cart")throw new CommerceError("Use the current reviewed cart")
    const values=object(input.values),payload=await approvalApi(operation,values)
    if(operation==="draft")return{result:{payload:readDraftApproval(payload,{draftOrderId:identifier(values.draftOrderId),revision:typeof values.revision==="number"?values.revision:NaN,propositionId:identifier(values.propositionId),acceptanceId:identifier(values.acceptanceId)})}}
    return {result:{payload}}
  }
 },
 async action(ctx){
 const {action,scope,business,customer,capabilities,session,fetchMedusa,getCart}=ctx
const approvalApi=async(operation:string,values:Entity={})=>{let request;try{request=approvalRequest(scope,operation,values)}catch(error){throw new CommerceError(error instanceof Error?error.message:"Check approval request")};return fetchMedusa(request.path,request.method,request.body,request.query,{scope})}
  if(action==="requestApproval") {
    if(!business||!customer||!capabilities?.approvals?.canInitiate)throw new CommerceError("New approval requests are unavailable",403)
    const cart=await getCart(),review=session.reviews?.[scope]
    if(!cart||!review?.deliveryFingerprint||review.fingerprint!==checkoutFingerprint(cart))throw new CommerceError("Review the current delivery and totals before requesting approval",409)
    const response=await approvalApi("request",{cartId:cart.id}),approval=object(response.approval)
    if(approval.status!=="pending")throw new CommerceError("This candidate already has a decision. Refresh its approval before trying again.",409)
    if(approval.cart_id!==cart.id||!approval.id)throw new CommerceError("Unexpected approval response",502)
    delete session.carts[scope]
    if(session.reviews)delete session.reviews[scope]
    ctx.save()
    ctx.result={approval}
  }
 },
 async snapshot(ctx){const {scope,business,capabilities,extensions,fetchMedusa,cart}=ctx
const approvalApi=async(operation:string,values:Entity={})=>{let request;try{request=approvalRequest(scope,operation,values)}catch(error){throw new CommerceError(error instanceof Error?error.message:"Check approval request")};return fetchMedusa(request.path,request.method,request.body,request.query,{scope})}
  if(cart&&business&&capabilities?.approvals?.read){
    try{extensions.approvalCart=readCartApproval(await approvalApi("cart",{cartId:cart.id}))}
    catch(error){extensions.approvalError=error instanceof Error?error.message:"Approval status is unavailable"}
  }
 },
 async cartLocked(ctx,cart){const {scope,fetchMedusa}=ctx
const approvalApi=async(operation:string,values:Entity={})=>{let request;try{request=approvalRequest(scope,operation,values)}catch(error){throw new CommerceError(error instanceof Error?error.message:"Check approval request")};return fetchMedusa(request.path,request.method,request.body,request.query,{scope})}
 if(!ctx.business)return false
 const approval=readCartApproval(await approvalApi("cart",{cartId:cart.id}))
 return approval.request?.status==="pending"||approval.request?.status==="approved"
 },
 async checkout(ctx,cart){const {scope,fetchMedusa}=ctx
const approvalApi=async(operation:string,values:Entity={})=>{let request;try{request=approvalRequest(scope,operation,values)}catch(error){throw new CommerceError(error instanceof Error?error.message:"Check approval request")};return fetchMedusa(request.path,request.method,request.body,request.query,{scope})}
 if(ctx.business&&!readCartApproval(await approvalApi("cart",{cartId:cart.id})).can_place)throw new CommerceError("This Company purchase requires approval before payment",403)
 },
}
