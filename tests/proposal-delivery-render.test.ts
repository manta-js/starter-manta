import assert from "node:assert/strict"
import test from "node:test"
import {readFileSync} from "node:fs"
import {createRequire} from "node:module"
import vm from "node:vm"
import ts from "typescript"
import {createElement} from "react"
import {renderToStaticMarkup} from "react-dom/server"
import {parseOfferDelivery} from "../src/features/negotiation/delivery.ts"
import {mapNegotiation} from "../src/lib/server/mapping.ts"

const record=mapNegotiation({id:"proposal_a",origin:"merchant",revision:2,status:"published",delivery_deferred:true,draft_order:{id:"draft_a",items:[],total:42}},"company_a")
const delivery=parseOfferDelivery({revision:2,draft_version:8,shipping_addresses:[{id:"address_a",address_1:"1 Factory Street",city:"Paris",country_code:"fr"}],shipping_options:[{id:"option_a",name:"Standard",shipping_profile_id:"profile_a",shipping_profile_name:"Standard products"},{id:"option_b",name:"Large delivery",shipping_profile_id:"profile_b",shipping_profile_name:"Large products"}],selected_shipping_address_id:"address_a",selected_shipping_option_id:"option_a",selected_shipping_option_ids:["option_a","option_b"],order:{id:"draft_a",shipping_total:5},quote_total:47,currency_code:"eur",ready:true},record)
function render(view:typeof delivery|null){
 const file=new URL("../src/features/negotiation/delivery-checkout.tsx",import.meta.url),nativeRequire=createRequire(file),exports={} as {OfferDeliveryCheckout:import("react").ComponentType<{record:typeof record;onObserve:()=>void}>}
 let cursor=0
 const state=[view,false,"",view?.selectedOptionIds??[]]
 vm.runInNewContext(ts.transpileModule(readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require(name:string){
  if(name==="@/components/checkout-shipping"){
   const component=new URL("../src/components/checkout-shipping.tsx",import.meta.url),exports={}
   vm.runInNewContext(ts.transpileModule(readFileSync(component,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:nativeRequire})
   return exports
  }
  if(name==="react")return{...nativeRequire(name),useState:()=>[state[cursor++],()=>{}],useEffect:()=>{},useRef:(value:unknown)=>({current:value})}
  if(name==="@/lib/demo-store")return{useDemo:()=>({busy:false,readOfferDelivery:async()=>delivery,setOfferDelivery:async()=>delivery})}
  if(name.startsWith("@/components/ui/"))return new Proxy({},{get:()=>"div"})
  if(name==="./delivery")return nativeRequire("./delivery.ts")
  return nativeRequire(name)
 }})
 return renderToStaticMarkup(createElement(exports.OfferDeliveryCheckout,{record,onObserve:()=>{}}))
}
test("delivery checkout displays native profile labels and final shipping-inclusive price before consent",()=>{
 const html=render(delivery)
 for(const label of ["Company delivery address","Standard products","Large products","Final total","€47.00","€5.00"])assert.ok(html.includes(label),label)
 assert.ok(!html.includes("Review delivery and final total"),"do not request another review when the selected total is current")
 assert.ok(!html.includes("Accept offer"),"commercial consent remains in the existing offer action")
})
test("an unread delivery checkout shows loading instead of a final total",()=>{
 const html=render(null)
 assert.ok(html.includes("Loading delivery"))
 assert.ok(!html.includes("Final total"))
})
