import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {stripTypeScriptTypes} from "node:module"
import {runInNewContext} from "node:vm"
import {createHmac, timingSafeEqual, randomUUID} from "node:crypto"
import * as mapping from "../src/lib/server/mapping.ts"
import * as review from "../src/lib/server/checkout-review.ts"
import {completedGuestCartId} from "../src/lib/server/guest-order-recovery.ts"
import {effectiveCommerceMode} from "../src/lib/commerce.ts"
import {paymentMethods} from "../src/lib/server/extension-protocol.ts"
import type {Snapshot} from "../src/lib/connected-contract"

// Run the actual server action with native Store field selection and a signed
// pre-completion cookie. No response cookie from the successful checkout exists.
const source=readFileSync(new URL("../src/lib/server/commerce.ts",import.meta.url),"utf8")
const program=stripTypeScriptTypes(source.replace(/^import[^\n]*\n/gm,"").replace(/^export /gm,""),{mode:"transform"})+"\ncommerce"
function nativeStore(completed=true){
 const config={mode:"b2c",backend:"http://native.test",key:"pk_native",region:"region_a",channel:"channel_a",secret:"native-recovery-test-secret",secure:false}
 const nativeCart={id:"cart_native",updated_at:"2026-12-14T10:00:00Z",completed_at:completed?"2026-12-14T10:01:00Z":null,items:[{id:"item_a",product_id:"product_a",variant_id:"variant_a",quantity:1,unit_price:10,total:10}],subtotal:10,tax_total:0,shipping_total:0,total:10}
 const nativeOrder={id:"order_native",status:"pending",total:10,items:nativeCart.items,created_at:"2026-12-14T10:01:00Z"}
 const jars=new Map<string,string>(),requests:Array<{method:string;path:string}>=[]
 const payload=Buffer.from(JSON.stringify({owner:null,carts:{personal:nativeCart.id}})).toString("base64url")
 jars.set("manta_b2c_commerce",payload+"."+createHmac("sha256",config.secret).update(payload).digest("base64url"))
 const fetch=async(url:URL,init?:RequestInit)=>{
  const method=init?.method??"GET";requests.push({method,path:url.pathname})
  let result:unknown
  if(url.pathname==="/store/regions/region_a")result={region:{countries:[]}}
  else if(url.pathname==="/store/payment-providers")result={payment_providers:[]}
  else if(url.pathname==="/store/products")result={products:[],count:0}
  else if(url.pathname==="/store/carts/cart_native"&&method==="GET"){
   const fields=(url.searchParams.get("fields")??"").split(",")
   // Like native Medusa, do not return completed_at unless it was selected.
   result={cart:Object.fromEntries(Object.entries(nativeCart).filter(([key])=>fields.some(field=>field===key||field==="+"+key||field==="*"+key||field.startsWith("*"+key+"."))))}
  }else if(url.pathname==="/store/carts/cart_native/complete"&&method==="POST"){
   assert.equal(completed,true,"An uncompleted cart must never enter guest recovery")
   result={type:"order",order:nativeOrder}
  }else if(url.pathname==="/store/orders/order_native"&&method==="GET")result={order:nativeOrder}
  else assert.fail(`Unexpected native request: ${method} ${url.pathname}`)
  return new Response(JSON.stringify(result),{status:200})
 }
 const commerce=runInNewContext(program,{...mapping,...review,completedGuestCartId,effectiveCommerceMode,paymentMethods,createHmac,timingSafeEqual,randomUUID,Buffer,URL,Response,AbortSignal,fetch,getConfig:()=>config,cookies:async()=>({get:(name:string)=>jars.has(name)?{value:jars.get(name)}:undefined,set:(name:string,value:string)=>jars.set(name,value)})}) as (action:string,scope:string,input:Record<string,unknown>)=>Promise<{snapshot:Snapshot;result?:{orderId:string}}>
 return{commerce,requests,nativeOrder}
}
test("a lost guest confirmation is recovered from the field-projected native completed cart without a second order",async()=>{
 const {commerce,requests,nativeOrder}=nativeStore()
 const first=await commerce("snapshot","personal",{})
 assert.equal(first.snapshot.cart.id,undefined);assert.equal(first.snapshot.cart.lines.length,0)
 assert.equal(first.snapshot.guestOrderRecovery,true,"Native completed cart must expose explicit guest confirmation recovery")
 assert.equal(requests.filter(row=>row.method==="POST").length,0,"A snapshot must not retry checkout")
 const recovered=await commerce("recoverGuestOrder","personal",{})
 assert.equal(recovered.result?.orderId,nativeOrder.id);assert.equal(recovered.snapshot.orders.length,1);assert.equal(recovered.snapshot.orders[0].id,nativeOrder.id);assert.equal(recovered.snapshot.guestOrderRecovery,false)
 const refreshed=await commerce("snapshot","personal",{})
 assert.equal(refreshed.snapshot.orders.length,1);assert.equal(refreshed.snapshot.orders[0].id,nativeOrder.id)
 await assert.rejects(commerce("recoverGuestOrder","personal",{}),error=>(error as Error&{status:number}).status===409)
 assert.deepEqual(requests.filter(row=>row.method==="POST").map(row=>row.path),["/store/carts/cart_native/complete"],"Only explicit native linked-order recovery is allowed, with no payment preparation")
})
test("checkout replay after a lost response leaves the native completed cart recoverable",async()=>{
 const {commerce,requests}=nativeStore()
 await assert.rejects(commerce("checkout","personal",{reviewToken:"lost-review"}),error=>(error as Error&{status:number}).status===409)
 assert.equal((await commerce("snapshot","personal",{})).snapshot.guestOrderRecovery,true)
 assert.equal(requests.filter(row=>row.method==="POST").length,0)
})
test("a native uncompleted cart remains active and never offers guest order recovery",async()=>{
 const {commerce,requests}=nativeStore(false)
 const {snapshot}=await commerce("snapshot","personal",{})
 assert.equal(snapshot.cart.id,"cart_native");assert.equal(snapshot.cart.lines.length,1);assert.equal(snapshot.guestOrderRecovery,false)
 await assert.rejects(commerce("recoverGuestOrder","personal",{}),error=>(error as Error&{status:number}).status===409)
 assert.equal(requests.filter(row=>row.method==="POST").length,0)
})
