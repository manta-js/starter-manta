import {nativePlacementView, placementAuthority} from "../src/features/negotiation/placement-authority.ts"
import test from "node:test"
import assert from "node:assert/strict"
import ts from "typescript"
import {readFileSync, existsSync} from "node:fs"
import {resolve, dirname} from "node:path"
import {fileURLToPath, pathToFileURL} from "node:url"
import {createRequire} from "node:module"
import vm from "node:vm"
import {createElement, type ComponentType} from "react"
import {renderToStaticMarkup} from "react-dom/server"
import {mapNegotiation} from "../src/lib/server/mapping.ts"
import type {CommercialRecord} from "../src/lib/data"
const root=fileURLToPath(new URL("../",import.meta.url))
function render(record:CommercialRecord){
 const cache=new Map<string,Record<string,unknown>>()
 const model={busy:false,placeOffer:async()=>{throw new Error("SSR must never place a purchase")},refreshCommercial:async()=>{}}
 function load(file:string):Record<string,unknown>{
  if(cache.has(file))return cache.get(file)!
  const exports:Record<string,unknown>={};cache.set(file,exports)
  const nativeRequire=createRequire(pathToFileURL(file))
  const require=(id:string)=>{
   if(id==="@/lib/demo-store")return {useDemo:()=>model}
   if(id.startsWith("@/")||id.startsWith("@manta/")||id.startsWith(".")){
    const base=id.startsWith("@/")?resolve(root,"src",id.slice(2)):id.startsWith("@manta/")?resolve(root,".manta/generated",id.slice(7)):resolve(dirname(file),id)
    const target=[base,base+".ts",base+".tsx"].find(value=>existsSync(value)&&/\.tsx?$/.test(value))
    if(target)return load(target)
   }
   return nativeRequire(id)
  }
  const code=ts.transpileModule(readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText
  vm.runInNewContext(code,{exports,require,console,process,URL,URLSearchParams,Date,Intl})
  return exports
 }
 const component=load(resolve(root,"src/features/negotiation/native-placement.tsx")).DraftPlacementPanel as ComponentType<{record:CommercialRecord}>
 const html=renderToStaticMarkup(createElement(component,{record})),button=html.match(/<button([^>]*)>(Place order|Resume order placement|Resume order confirmation)<\/button>/)
 assert.ok(button,"The native placement action is present")
 return {html,disabled:/\bdisabled(?:=|\s|$)/.test(button[1]),label:button[2]}
}
const offer={id:"proposal_a",origin:"merchant",company_id:"company_a",draft_order_id:"draft_a",revision:1,status:"published",draft_order:{id:"draft_a",items:[],total:10},commercial_acceptance:{id:"accept_a",proposition_id:"proposal_a",company_id:"company_a",draft_order_id:"draft_a",revision:1},allowed_actions:{place:true,resume_placement:false},placement:{state:"none",resume_available:false,finalization_available:false}}
test("reloading a persisted reconciliation renders payment review and disables native placement",()=>{
 const view=render(mapNegotiation({...offer,allowed_actions:{place:false,resume_placement:false},placement:{state:"reconciliation_required",resume_available:false,finalization_available:false}},"company_a"))
 assert.match(view.html,/Payment needs review/)
 assert.equal(view.disabled,true)
})
test("absence of both server placement actions cannot enable a new purchase",()=>{
 assert.equal(render(mapNegotiation({...offer,allowed_actions:{place:false,resume_placement:false}},"company_a")).disabled,true)
})
test("a native server-authorized purchase remains available without Approvals",()=>{
 const view=render(mapNegotiation(offer,"company_a"));assert.equal(view.disabled,false);assert.equal(view.label,"Place order")
})
test("a permitted persisted resumption remains available after reload",()=>{
 const view=render(mapNegotiation({...offer,allowed_actions:{place:false,resume_placement:true},placement:{state:"pending",resume_available:true,finalization_available:false}},"company_a"))
 assert.equal(view.disabled,false);assert.equal(view.label,"Resume order placement")
})

test("a newer persisted financial refusal supersedes an earlier local resumption hint",()=>{
 const initial=mapNegotiation(offer,"company_a"),local={authority:placementAuthority(initial),reply:{state:"pending",resumeAvailable:true,requiresAction:false}}
 assert.equal(nativePlacementView(initial,local).canPlace,true)
 const current=mapNegotiation({...offer,allowed_actions:{place:false,resume_placement:false},placement:{state:"reconciliation_required",resume_available:false,finalization_available:false}},"company_a")
 const view=nativePlacementView(current,local);assert.equal(view.reconciliation,true);assert.equal(view.canPlace,false)
})
test("native converted-order finalization retains its explicitly permitted resumption",()=>{
 const view=render(mapNegotiation({...offer,expired:true,payment_options:[{id:"native_option"}],allowed_actions:{place:false,resume_placement:true},placement:{state:"converted",resume_available:true,finalization_available:true,order_id:"draft_a"}},"company_a"))
 assert.equal(view.disabled,false);assert.equal(view.label,"Resume order confirmation")
 assert.match(view.html,/Order confirmation pending/)
})

for(const state of ["converting","reconciliation_required"])test(`an already-converted native Order retains explicit finalization in ${state}`,()=>{
 const view=render(mapNegotiation({...offer,allowed_actions:{place:false,resume_placement:true},placement:{state,resume_available:true,finalization_available:true,order_id:"draft_a"}},"company_a"))
 assert.equal(view.disabled,false);assert.equal(view.label,"Resume order confirmation");assert.match(view.html,/Order confirmation pending/)
})

import {showProposalPayment} from "../src/features/negotiation/placement-authority.ts"
test("approval-aware card entry stays with the acting payer and is absent while a request is pending",()=>{
 const record={placementActions:["request_approval"]} as CommercialRecord
 assert.equal(showProposalPayment(record,false,false),true)
 assert.equal(showProposalPayment(record,true,false),false)
 assert.equal(showProposalPayment(record,true,true),false)
 assert.equal(showProposalPayment({...record,placementActions:["place"]},true,true),true)
 assert.equal(showProposalPayment({...record,placementActions:["resume_placement"],placement:{state:"requires_action",resumeAvailable:true} as CommercialRecord["placement"]},true,true),true)
})
