import type {CartApprovalStatus,DraftApprovalStatus} from "../approvals"
type Input=Record<string,unknown>
type Request={path:string;method:"GET"|"POST";body?:Input;query?:Record<string,string|number>}
const id=(value:unknown)=>{if(typeof value!=="string"||!/^[a-zA-Z0-9_-]{1,100}$/.test(value))throw new Error("Invalid approval resource identifier");return value}
const statuses=["pending","approved","rejected","invalidated"]
const money=(value:unknown)=>{if(typeof value!=="string"||!/^(0|[1-9][0-9]{0,27})(\.[0-9]{1,20})?$/.test(value))throw new Error("Enter a nonnegative decimal amount with up to 20 decimal places");return value}
const currency=(value:unknown)=>{if(typeof value!=="string"||!/^[a-z]{3}$/.test(value))throw new Error("Choose a native currency code");return value}
export function approvalRequest(scope:string,operation:string,input:Input={}):Request{
 if(scope==="personal")throw new Error("Choose a Company workspace")
 const base=`/store/b2b/companies/${id(scope)}`
 const page=()=>{const offset=input.offset??0;if(!Number.isSafeInteger(offset)||Number(offset)<0||Number(offset)>100000)throw new Error("Invalid approval page");return{limit:20,offset:Number(offset)}}
 switch(operation){
  case "index":{
   if(input.status!==undefined&&!statuses.includes(String(input.status)))throw new Error("Choose a valid approval status")
   return {path:`${base}/approvals`,method:"GET",query:{...page(),...(input.status?{status:String(input.status)}:{}),...(input.buyerId?{buyer_id:id(input.buyerId)}:{})}}
  }
  case "detail":return{path:`${base}/approvals/${id(input.approvalId)}`,method:"GET"}
  case "cart":return{path:`${base}/carts/${id(input.cartId)}/approval`,method:"GET"}
  case "request":return{path:`${base}/approvals`,method:"POST",body:{cart_id:id(input.cartId)}}
  case "draft":return{path:`${base}/draft-orders/${id(input.draftOrderId)}/approval`,method:"GET"}
  case "requestDraft":{
   if(!Number.isSafeInteger(input.revision)||Number(input.revision)<1)throw new Error("Review the current offer revision")
   return{path:`${base}/approvals`,method:"POST",body:{resource_reference:{type:"draft_order",id:id(input.draftOrderId)},expected_revision:input.revision}}
  }
  case "decide":{
   if(!["approved","rejected","invalidated"].includes(String(input.status)))throw new Error("Choose a valid approval decision")
   return{path:`${base}/approvals/${id(input.approvalId)}`,method:"POST",body:{status:input.status}}
  }
  case "policies":return{path:`${base}/approval-policies`,method:"GET",query:{...page(),...(input.buyerId?{buyer_id:id(input.buyerId)}:{}),...(input.currencyCode?{currency_code:currency(input.currencyCode)}:{})}}
  case "setPolicy":return{path:`${base}/approval-policies`,method:"POST",body:{buyer_id:id(input.buyerId),currency_code:currency(input.currencyCode),limit:money(input.limit)}}
  default:throw new Error("Unsupported approval operation")
 }
}
export function readCartApproval(value:unknown):CartApprovalStatus{
 if(!value||typeof value!=="object"||Array.isArray(value))throw new Error("Approval status is unavailable")
 const row=value as Record<string,unknown>
 if(!["admin","employee"].includes(String(row.role))||typeof row.can_place!=="boolean"||typeof row.approval_required!=="boolean"||typeof row.period!=="string"||!Number.isFinite(Date.parse(row.period)))throw new Error("Invalid approval status")
 id(row.buyer_id);currency(row.currency_code);money(row.amount);money(row.committed);money(row.reserved)
 if(row.role==="admin"){if(row.limit!==null||row.remaining!==null)throw new Error("Invalid Admin allowance")}
 else{money(row.limit);money(row.remaining)}
 if(row.request!==null&&row.request!==undefined){const request=row.request as Record<string,unknown>;id(request.id);id(request.buyer_id);if(!statuses.includes(String(request.status)))throw new Error("Invalid approval request")}
 return row as unknown as CartApprovalStatus
}

/** Advice is useful only for the current accepted native Draft, never a Cart alias. */
export function readDraftApproval(value:unknown,expected:{draftOrderId:string;revision:number;propositionId:string;acceptanceId:string}):DraftApprovalStatus{
 const status=readCartApproval(value)
 const row=value as Record<string,unknown>
 const reference=row.resource_reference
 if(!reference||typeof reference!=="object"||Array.isArray(reference))throw new Error("Draft approval resource is unavailable")
 const resource=reference as Record<string,unknown>
 const draftOrderId=id(expected.draftOrderId),propositionId=id(expected.propositionId),acceptanceId=id(expected.acceptanceId)
 if(!Number.isSafeInteger(expected.revision)||expected.revision<1||row.cart_id!==null||resource.type!=="draft_order"||resource.id!==draftOrderId||row.resource_revision!==expected.revision||row.proposition_id!==propositionId||row.acceptance_id!==acceptanceId)throw new Error("This offer or its approval changed. Refresh and review it again.")
 return {...status,cart_id:null,resource_reference:{type:"draft_order",id:draftOrderId},resource_revision:expected.revision,proposition_id:propositionId,acceptance_id:acceptanceId}
}
