export type PurchaseResource={type:"cart"|"draft_order";id:string}
export type ApprovalState="pending"|"approved"|"rejected"|"invalidated"
export type ApprovalRequest={id:string;company_id:string;buyer_id:string;customer_id:string;cart_id:string|null;resource_reference?:PurchaseResource;resource_revision?:number|null;proposition_id?:string|null;acceptance_id?:string|null;currency_code:string;amount:string;snapshot:Record<string,unknown>;snapshot_hash:string;period:string;policy_version:number;policy_limit?:string;status:ApprovalState;rejection_reason?:string|null;can_edit?:boolean;handled_by:string|null;handled_at:string|null;invalidated_by:string|null;invalidated_at:string|null;reservation_id:string|null;consumed_order_id:string|null;created_at?:string;updated_at?:string}
export type PolicyMode="unlimited"|"always"|"per_order"|"monthly"
export type Spending={period:string;budgets:{buyer_id:string;currency_code:string;committed:string;reserved:string}[];orders:{buyer_id:string;currency_code:string;amount:string;order_id:string;placed_at:string}[]}
export type ApprovalPolicy={mode:PolicyMode;id:string;company_id:string;buyer_id:string;currency_code:string;limit:string;version:number;created_at?:string;updated_at?:string}
export type CartApprovalStatus={mode:PolicyMode;role:"admin"|"member";buyer_id:string;can_place:boolean;approval_required:boolean;currency_code:string;amount:string;period:string;limit:string|null;committed:string;reserved:string;remaining:string|null;request?:Partial<ApprovalRequest>&Pick<ApprovalRequest,"id"|"status"|"buyer_id">|null;blocked_reason?:string}
export type DraftApprovalStatus=CartApprovalStatus&{cart_id:null;resource_reference:{type:"draft_order";id:string};resource_revision:number;proposition_id:string;acceptance_id:string}

/** A historical decision is not a live edit lock; fundable native payment still is. */
export function purchaseIsLocked(input:{paymentPrepared?:boolean;request?:{status?:string}|null}):boolean{
 return input.paymentPrepared===true||input.request?.status==="pending"||input.request?.status==="approved"
}

export function purchaseActions(request: ApprovalRequest, buyerId?: string, customerId?: string, admin=false){
 const requester=buyerId===request.buyer_id&&customerId===request.customer_id
 const approved=request.status==="approved"&&!request.consumed_order_id
 return {
  edit: requester && request.can_edit===true && !!request.cart_id &&
    (request.status==="rejected"||request.status==="invalidated") &&
    !request.reservation_id && !request.consumed_order_id,
  checkout: approved && (requester||admin),
  decide: admin && request.status==="pending" && request.buyer_id!==buyerId && request.customer_id!==customerId,
 }
}

export function purchaseCheckoutPath(request:ApprovalRequest) {
 if (request.cart_id) return "/checkout?purchase="+encodeURIComponent(request.id)
 if (request.proposition_id) return "/sales-proposals/"+encodeURIComponent(request.proposition_id)+"/checkout"
 return null
}

export function canRequestApproval(status?: CartApprovalStatus, paymentPrepared = false) {
 if (!status?.approval_required || status.blocked_reason || paymentPrepared) return false
 const request = status.request
 return !request || request.status === "rejected" || request.status === "invalidated"
}
