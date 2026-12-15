import type {CartApprovalStatus} from "@/lib/approvals"
export function checkoutPlacementAllowed(business:boolean,status?:CartApprovalStatus){return !business||status?.can_place===true}
