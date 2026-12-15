import assert from "node:assert/strict"
import {readFileSync, existsSync} from "node:fs"
import {createRequire} from "node:module"
import {resolve, dirname} from "node:path"
import {fileURLToPath, pathToFileURL} from "node:url"
import vm from "node:vm"
import ts from "typescript"
import {createElement, type ComponentType} from "react"
import {renderToStaticMarkup} from "react-dom/server"
import {test} from "node:test"
// Render the real retail and shadcn components. Only the public view-model
// boundary is supplied here; this is not connected/native acceptance evidence.
const product={id:"product_private",name:"Everyday Tee",image:"/media/tee.jpg",collection:"Essentials",category:"Tops",color:"Black",price:39,tradePrice:26,description:"Cotton tee",variants:[{id:"variant_private",size:"Medium",sku:"TEE-M",price:39,options:[]}]}
function render(props:Record<string,unknown>,products:unknown[]=[product]){
 const src=fileURLToPath(new URL("../src",import.meta.url)),cache=new Map<string,Record<string,unknown>>()
 const model={products,busy:false,cartLocked:false,go(){throw new Error("SSR must not navigate")},listAction(){throw new Error("SSR must not mutate")},addListToCart(){throw new Error("SSR must not add to a cart")}}
 function load(file:string):Record<string,unknown>{
  if(cache.has(file))return cache.get(file)!
  const exports:Record<string,unknown>={};cache.set(file,exports)
  const nativeRequire=createRequire(pathToFileURL(file))
  const require=(id:string)=>{
   if(id==="@/lib/demo-store")return {useDemo:()=>model}
   if(id.startsWith("@/")||id.startsWith("@manta/")||id.startsWith(".")){
    const base=id.startsWith("@manta/")?resolve(src,"../.manta/generated",id.slice(7)):id.startsWith("@/")?resolve(src,id.slice(2)):resolve(dirname(file),id)
    const target=[base,base+".tsx",base+".ts",resolve(base,"index.tsx"),resolve(base,"index.ts")].find(candidate=>existsSync(candidate)&&/\.(?:tsx?|mjs|js)$/.test(candidate))
    if(target&&/\.tsx?$/.test(target))return load(target)
   }
   return nativeRequire(id)
  }
  const code=ts.transpileModule(readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText
  vm.runInNewContext(code,{exports,require,console,process,URL,URLSearchParams,Date,Intl})
  return exports
 }
 const component=load(resolve(src,"components/personal-wishlists.tsx")).PersonalWishlists as ComponentType<Record<string,unknown>>
 const html=renderToStaticMarkup(createElement(component,{rows:[],pending:false,act:async()=>{},refresh(){},...props}))
 return {html,text:html.replace(/<[^>]*>/g,"")}
}
const list={id:"list_private",scope:"personal",title:"Weekend favourites",items:[{id:"item_private",variant_id:"variant_private",quantity:1}]}
test("personal saved items render as illustrated retail cards with their actual variant",()=>{
 const {html,text}=render({list})
 assert.match(html,/<article/)
 assert.match(html,/<img[^>]*alt="Everyday Tee, Black"/)
 assert.match(text,/Everyday Tee/)
 assert.match(text,/Medium/)
 assert.match(text,/Add to cart/)
 assert.match(text,/Manage wishlist/)
 assert.match(text,/Select items/)
 assert.doesNotMatch(html,/<table/)
 assert.doesNotMatch(text,/requested quantity|Product variant|Add a product variant|Save an independent copy/)
 assert.doesNotMatch(text,/variant_private|list_private|item_private/)
 assert.equal((html.match(/type="number"/g)??[]).length,0)
})
test("wishlist collections keep their names and open the existing private list route",()=>{
 const {html,text}=render({list:null,rows:[list]})
 assert.match(html,/href="\/wishlist\/list_private"/)
 assert.match(text,/Weekend favourites/)
 assert.match(text,/Create wishlist/)
 assert.doesNotMatch(html,/<table/)
})
test("an unavailable saved reference remains explicit and cannot be added silently",()=>{
 const {html,text}=render({list},[])
 assert.match(text,/This item is currently unavailable/)
 assert.match(html,/aria-label="Remove Unavailable item from Weekend favourites"/)
 const addAll=[...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].find(match=>match[2].replace(/<[^>]*>/g,"")==="Add all to cart")
 assert(addAll&&/\bdisabled(?:=|\s|$)/.test(addAll[1]))
})
