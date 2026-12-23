import type {CommercialRecord} from "@/lib/data"
export type PlacementReply={state:string;resumeAvailable:boolean;requiresAction:boolean}
export type PlacementObservation={authority:string;reply:PlacementReply}
export function placementAuthority(record:CommercialRecord):string{return JSON.stringify([record.id,record.revision,record.placement??null,record.placementActions??[],!!record.paymentOptions?.length])}
/** An explicit native server action is necessary; absence of Approvals grants no financial action. */
export function nativePlacementView(record:CommercialRecord,observation?:PlacementObservation|null){
 const fresh=observation?.authority===placementAuthority(record)?observation.reply:undefined
 const persisted=record.placement
 const placement=fresh??(persisted?{state:persisted.state,resumeAvailable:persisted.resumeAvailable,requiresAction:persisted.state==="requires_action"}:undefined)
 const finalizing=persisted?.finalizationAvailable===true
 const reconciliation=placement?.state==="reconciliation_required"
 const attempted=!!placement&&!["none","not_started"].includes(placement.state)
 const resume=attempted&&(fresh?fresh.resumeAvailable===true:persisted?.resumeAvailable===true&&record.placementActions?.includes("resume_placement")===true)
 const allowed=attempted?resume:record.placementActions?.includes("place")===true
 const companyPaymentFlow=!finalizing&&!!record.paymentOptions?.length
 return {placement,finalizing,reconciliation,resume,companyPaymentFlow,canPlace:allowed&&(!reconciliation||(finalizing&&resume))&&!companyPaymentFlow}
}

/** A member may accept terms before the approver takes over payment. */
export function showProposalPayment(record:CommercialRecord,approvals:boolean,accepted:boolean){
 return !approvals||(accepted&&nativePlacementView(record).canPlace)
}
