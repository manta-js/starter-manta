import assert from "node:assert/strict"
import test from "node:test"
import {readFileSync} from "node:fs"
import {createRequire} from "node:module"
import ts from "typescript"
import {createElement,type ComponentType} from "react"
import {renderToStaticMarkup} from "react-dom/server"
import {showProposalPayment} from "../src/features/negotiation/placement-authority.ts"
import {mapNegotiation} from "../src/lib/server/mapping.ts"

const stripeProvider="pp_stripe_stripe"
const native=createRequire(import.meta.url)
const checkout=ts.transpileModule(readFileSync(new URL("../src/features/negotiation/checkout.tsx",import.meta.url),"utf8"),
 {compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText

function render(canPlace:boolean,providerId= stripeProvider){
 const record=mapNegotiation({id:"offer",origin:"merchant",company_id:"company",draft_order_id:"draft",revision:1,status:"published",draft_order:{id:"draft",items:[],total:10},
  commercial_acceptance:{id:"accept",proposition_id:"offer",company_id:"company",draft_order_id:"draft",revision:1},
  allowed_actions:{place:canPlace,request_approval:!canPlace},placement:{state:"none",resume_available:false,finalization_available:false}},"company")
 const demo={company:{id:"company"},extensions:{paymentMethods:[{id:providerId,kind:providerId===stripeProvider?"stripe":"test"}],approvals:{read:true}}}
 const box=({children}:{children:string})=>children
 const mocks:Record<string,unknown>={
   "@/lib/demo-store":{useDemo:()=>demo},
   "@/components/stripe-card":{stripeProvider,useStripeCard:(active:boolean)=>({field:active?"Stripe card":null,ready:!active})},
   "@/components/ui/button":{}, "@/components/ui/card":{Card:box,CardContent:box},
   "@/components/checkout":{CheckoutLayout:box,CheckoutSummary:()=>null,CheckoutPayment:({value}:{value:string})=>value},
   "@manta/features.client":{DraftPlacementPanel:()=>"Approval status"},
   "./placement-authority":{showProposalPayment},"./delivery":{offerDeliveryReady:()=>true},"./delivery-checkout":{}
 }
 const result:Record<string,ComponentType<{record:typeof record}>>={}
 new Function("require","exports",checkout)((id:string)=>mocks[id]??native(id),result)
 return renderToStaticMarkup(createElement(result.ProposalCheckout,{record}))
}
test("a Stripe-only region shows card entry for the approved payer, never for a requester",()=>{
 const payer=render(true)
 assert.match(payer,/pp_stripe_stripe/)
 assert.match(payer,/Stripe card/)
 const requester=render(false)
 assert.doesNotMatch(requester,/Stripe card|pp_stripe_stripe/)
 assert.match(requester,/Approval status/)
 assert.match(render(true,"pp_system_default"),/pp_system_default/)
})
