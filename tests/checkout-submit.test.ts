import assert from "node:assert/strict"
import test from "node:test"
import {readFileSync} from "node:fs"
import {createRequire} from "node:module"
import vm from "node:vm"
import ts from "typescript"
import {createElement} from "react"
import {renderToStaticMarkup} from "react-dom/server"

const file=new URL("../src/components/checkout.tsx",import.meta.url)
const native=createRequire(file)
const exports:{CheckoutActions?:(props:{placeDisabled:boolean;onPlace?():void})=>React.ReactElement}={}
const script=ts.transpileModule(readFileSync(file,"utf8"),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}
}).outputText
vm.runInNewContext(script,{exports,require:(id:string)=>{
 if(id==="react/jsx-runtime")return native(id)
 if(id==="@/components/ui/button")return {Button:"button"}
 if(id==="lucide-react")return {ArrowRight:()=>null}
 return {}
}})

for(const draft of [true,false]){
 test((draft?"Proposal":"Cart")+" has one explicit order action guarded by readiness",()=>{
  for(const pending of [true,false]){
   const html=renderToStaticMarkup(createElement(exports.CheckoutActions!,{
    placeDisabled:pending,onPlace:draft?()=>{}:undefined
   }))
   assert.equal(html.match(/<button\b/g)?.length,1)
   assert.match(html,/Place order/)
   assert.doesNotMatch(html,/Review order/i)
   assert.equal(html.includes("disabled="),pending)
   assert.ok(html.includes('type="'+(draft?"button":"submit")+'"'))
  }
 })
}
