export type PurchaseResource={type:"cart"|"draft_order";id:string}
export type ApprovalState="pending"|"approved"|"rejected"|"invalidated"
export type ApprovalRequest={id:string;company_id:string;buyer_id:string;customer_id:string;cart_id:string|null;resource_reference?:PurchaseResource;resource_revision?:number|null;proposition_id?:string|null;acceptance_id?:string|null;currency_code:string;amount:string;snapshot:Record<string,unknown>;snapshot_hash:string;period:string;policy_version:number;policy_limit?:string;status:ApprovalState;handled_by:string|null;handled_at:string|null;invalidated_by:string|null;invalidated_at:string|null;reservation_id:string|null;consumed_order_id:string|null;created_at?:string;updated_at?:string}
export type ApprovalPolicy={id:string;company_id:string;buyer_id:string;currency_code:string;limit:string;version:number;created_at?:string;updated_at?:string}
export type CartApprovalStatus={role:"admin"|"employee";buyer_id:string;can_place:boolean;approval_required:boolean;currency_code:string;amount:string;period:string;limit:string|null;committed:string;reserved:string;remaining:string|null;request?:Partial<ApprovalRequest>&Pick<ApprovalRequest,"id"|"status"|"buyer_id">|null;blocked_reason?:string}
export type DraftApprovalStatus=CartApprovalStatus&{cart_id:null;resource_reference:{type:"draft_order";id:string};resource_revision:number;proposition_id:string;acceptance_id:string}

/** A historical decision is not a live edit lock; fundable native payment still is. */
export function purchaseIsLocked(input:{paymentPrepared?:boolean;request?:{status?:string}|null}):boolean{
 return input.paymentPrepared===true||input.request?.status==="pending"||input.request?.status==="approved"
}
