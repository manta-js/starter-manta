import {CommerceError} from "./commerce-guards"
import {composition} from "@manta/manifest"
import type {Capabilities} from "./commercial"
import {serverFeatures} from "@manta/features.server"
const selected=(id:string)=>serverFeatures.some(feature=>feature.id===id)
export function staticCapabilities():Capabilities|undefined {
 const mode:string=composition.commerceMode
 if(mode==="b2c")return undefined
 const feature=(id:string)=>({installed:selected(id),read:selected(id),canInitiate:selected(id),enabled:selected(id)})
 return {version:1,core:true,mode:mode==="b2b"?"b2b_only":"mixed",quotation:feature("quotation"),salesProposals:feature("sales-proposals"),documents:feature("documents"),lists:feature("lists"),approvals:feature("approvals"),purchaseRules:feature("purchase-rules"),companyCredit:feature("company-credit"),bankTransfer:feature("bank-transfer")}
}
const actions:Record<string,string[]>={quotation:["requestQuote"],"sales-proposals":["readOfferDelivery","setOfferDelivery"],documents:["documents","document","generateLineSheet","orderDocuments","orderDocument"],lists:["lists","listCart"],approvals:["approval","requestApproval"],"company-credit":["applyCredit","removeCredit","creditHistory"],"bank-transfer":["uploadBankProof","bankOrder","downloadBankProof"]}
export function assertStaticAction(action:string){
 const id=Object.keys(actions).find(id=>actions[id].includes(action))
 if(id&&!selected(id))throw new CommerceError("This route is absent from the storefront composition",404)
 if(["placeOffer","updateRecord","negotiationMessages","reviseNegotiation","sendNegotiationMessage","cancelNegotiation"].includes(action)&&!selected("quotation")&&!selected("sales-proposals"))throw new CommerceError("Negotiation is absent from the storefront composition",404)
}
