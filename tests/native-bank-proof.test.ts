import {serverFixture} from "./server-fixture.ts"
import test from "node:test"
import assert from "node:assert/strict"
import {createHmac} from "node:crypto"
import * as review from "../src/lib/server/checkout-review.ts"
const BANK="pp_bank-transfer_bank",SYSTEM="pp_system_default"
async function bankStore(options:{provider?:string;sessionStatus?:string;read?:boolean;member?:boolean;role?:"admin"|"employee";compositionHash?:string}={}){
 const config={mode:"b2b",backend:"http://native.test",key:"pk_native",region:"region_a",channel:"channel_a",secret:"bank-proof-behaviour-test-secret",secure:false}
 const cart:Record<string,unknown>={id:"cart_a",updated_at:"2026-12-14T10:00:00Z",email:"buyer@example.test",currency_code:"eur",completed_at:null,items:[{id:"item_a",product_id:"product_a",variant_id:"variant_a",quantity:1,unit_price:10,total:10}],subtotal:10,tax_total:0,shipping_total:0,total:10,payment_collection:options.sessionStatus?{payment_sessions:[{id:"session_a",provider_id:BANK,status:options.sessionStatus}]}:null}
 const proofs:Array<{id:string;filename:string;mime_type:string;size:number;created_at:string}>=[]
 const jars=new Map<string,string>(),requests:Array<{method:string;path:string}>=[]
 const session={mode:"b2b",owner:"customer_a",carts:{company_a:cart.id},reviews:options.provider?{company_a:{providerId:options.provider,token:"review_a",fingerprint:review.checkoutFingerprint(cart),shippingOptions:[],selectedShippingOptionId:"shipping_a"}}:{}}
 const payload=Buffer.from(JSON.stringify(session)).toString("base64url")
 jars.set("manta_b2b_auth","owned-unit-auth")
 jars.set("manta_b2b_commerce",payload+"."+createHmac("sha256",config.secret).update(payload).digest("base64url"))
 const fetch=async(url:URL,init?:RequestInit)=>{
  const method=init?.method??"GET";requests.push({method,path:url.pathname});let result:unknown
  const base="/store/b2b/companies/company_a",path=url.pathname
  if(path==="/store/b2b/starter-capabilities")result={version:1,core:true,mode:"b2b_only",quotation:{installed:false,read:false,canInitiate:false},salesProposals:{installed:false,read:false,canInitiate:false},bankTransfer:{installed:true,read:options.read!==false,canInitiate:options.read!==false}}
  else if(path==="/store/b2b/admission-settings")result={admission_settings:{registration_mode:"review",invitations_enabled:false}}
  else if(path==="/store/regions/region_a")result={region:{countries:[]}}
  else if(path==="/store/customers/me")result={customer:{id:"customer_a",email:"buyer@example.test"}}
  else if(path==="/store/b2b/me/companies")result={companies:options.member===false?[]:[{id:"company_a",name:"Owned Company",currency_code:"eur",buyer_id:"buyer_a",buyer_role:options.role??"admin"}],count:options.member===false?0:1}
  else if(path==="/store/bank-transfer-settings")result={bank_transfer_capability:{available:true}}
  else if(path==="/store/payment-providers")result={payment_providers:[{id:SYSTEM},{id:BANK}]}
  else if(path===base+"/products")result={products:[],count:0}
  else if(path===base+"/orders")result={orders:[],count:0}
  else if(path===base+"/addresses")result={addresses:[],count:0}
  else if(path===base+"/members")result={members:[],count:0}
  else if(path===base+"/invitations")result={invitations:[],count:0}
  else if(path===base+"/carts/cart_a/payment-sessions"&&method==="POST"){cart.payment_collection={payment_sessions:[{id:"native_session_a",provider_id:SYSTEM,status:"authorized"}]};result={cart}}
  else if(path===base+"/carts/cart_a/complete"&&method==="POST"){cart.completed_at="2026-12-15T00:00:00Z";result={type:"order",order:{id:"order_member",items:cart.items,total:10,status:"pending"}}}
  else if(path===base+"/carts/cart_a"&&method==="GET")result={cart}
  else if(path===base+"/carts/cart_a"&&method==="POST"){Object.assign(cart,JSON.parse(String(init?.body)));result={cart}}
  else if(path===base+"/carts/cart_a/taxes"&&method==="POST")result={cart}
  else if(path===base+"/carts/cart_a/shipping-options")result={shipping_options:[{id:"shipping_a",name:"Owned delivery",amount:0}]}
  else if(path===base+"/carts/cart_a/shipping-methods"&&method==="POST"){cart.shipping_methods=[{id:"shipping_line_a",shipping_option_id:"shipping_a",name:"Owned delivery",amount:0}];result={cart}}
  else if(path==="/store/bank-transfers/carts/cart_a"&&method==="GET")result={cart:{id:cart.id,completed_at:null},bank_transfer:null,proofs,bank_transfer_settings:{instructions:"Owned QA bank instructions",proof_required:true,enabled:true}}
  else if(path==="/store/bank-transfers/carts/cart_a/proof"&&method==="POST"){
   assert.equal(cart.payment_collection,null,"Proof upload must not need a PSP session")
   const body=JSON.parse(String(init?.body));assert.equal(body.filename,"proof.pdf");proofs.push({id:"proof_a",filename:body.filename,mime_type:"application/pdf",size:20,created_at:"2026-12-14T10:00:00Z"});result={proof:proofs[0]}
  }else assert.fail(`Unexpected native request: ${method} ${path}`)
  return new Response(JSON.stringify(result),{status:200})
 }
 const {commerce,composition}=await serverFixture(config,options.read===false?[]:["bank-transfer"],{fetch,cookies:async()=>({get:(name:string)=>jars.has(name)?{value:jars.get(name)}:undefined,set:(name:string,value:string)=>jars.set(name,value)})})

 if(options.provider){const current={...session,reviews:{company_a:{...session.reviews.company_a,compositionHash:options.compositionHash??composition.compositionHash}}};const encoded=Buffer.from(JSON.stringify(current)).toString("base64url");jars.set("manta_b2b_commerce",encoded+"."+createHmac("sha256",config.secret).update(encoded).digest("base64url"))}

 return{commerce,cart,requests}
}
function noPaymentEffects(requests:Array<{method:string;path:string}>){assert.equal(requests.filter(row=>/payment|complete/.test(row.path)&&row.method!=="GET").length,0,"Bank display/proof must never initialize PSP or complete an order")}
test("a server-reviewed Bank selection exposes required proof before any payment session and survives reload",async()=>{
 const f=await bankStore({provider:BANK})
 for(let n=0;n<2;n++){
  const reply=await f.commerce("snapshot","company_a",{})
  assert.equal(reply.snapshot.extensions?.bank?.bank_transfer_settings?.proof_required,true)
  assert.equal(reply.snapshot.extensions?.bank?.bank_transfer,null)
  assert.equal(reply.snapshot.extensions?.paymentPrepared,false)
 }
 assert.equal(f.cart.payment_collection,null);assert.equal(f.cart.completed_at,null);noPaymentEffects(f.requests)
 assert.equal(f.requests.filter(row=>row.method!=="GET").length,0)
})
test("actual server checkout review opens Bank proof and upload works before PSP, then remains visible",async()=>{
 const f=await bankStore()
 const prepared=await f.commerce("prepareCheckout","company_a",{providerId:BANK,email:"buyer@example.test",name:"Owned Buyer",address:"1 Test Street",postal:"75001",city:"Paris",country:"fr",phone:"0000000000"})
 assert.equal(prepared.snapshot.extensions?.bank?.bank_transfer_settings?.proof_required,true)
 const uploaded=await f.commerce("uploadBankProof","company_a",{filename:"proof.pdf",content_base64:Buffer.from("%PDF-1.4 owned QA proof").toString("base64")})
 assert.equal(uploaded.result?.proofSubmitted,true)
 assert.equal(uploaded.snapshot.extensions?.bank?.proofs?.[0]?.id,"proof_a")
 assert.equal((await f.commerce("snapshot","company_a",{})).snapshot.extensions?.bank?.proofs?.length,1)
 assert.equal(f.cart.payment_collection,null);assert.equal(f.cart.completed_at,null);noPaymentEffects(f.requests)
})
for(const provider of [undefined,SYSTEM,"pp_bank-transfer_unknown"])test(`no Bank fetch for unselected/nonavailable provider ${provider??"none"} or forged input`,async()=>{
 const f=await bankStore({provider});const reply=await f.commerce("snapshot","company_a",{providerId:BANK})
 assert.equal(reply.snapshot.extensions?.bank,undefined);assert.equal(f.requests.some(row=>row.path==="/store/bank-transfers/carts/cart_a"),false);noPaymentEffects(f.requests)
})
test("an existing active Bank session remains readable without a selected review",async()=>{
 const f=await bankStore({sessionStatus:"pending"});assert.equal((await f.commerce("snapshot","company_a",{})).snapshot.extensions?.bank?.bank_transfer_settings?.proof_required,true);noPaymentEffects(f.requests)
})
for(const status of ["canceled","error"])test(`a ${status} Bank session alone does not activate the proof panel`,async()=>{
 const f=await bankStore({sessionStatus:status});assert.equal((await f.commerce("snapshot","company_a",{})).snapshot.extensions?.bank,undefined);noPaymentEffects(f.requests)
})
test("Bank read capability and Company membership remain mandatory",async()=>{
 const hidden=await bankStore({provider:BANK,read:false});assert.equal((await hidden.commerce("snapshot","company_a",{})).snapshot.extensions?.bank,undefined)
 const foreign=await bankStore({provider:BANK,member:false});await assert.rejects(foreign.commerce("snapshot","company_a",{}),error=>(error as Error&{status:number}).status===403)
 assert.equal(foreign.requests.some(row=>row.path.includes("bank-transfers")),false);noPaymentEffects(foreign.requests)
})

test("a Member checks out without Approvals while native payment and completion remain mandatory",async()=>{
 const fixture=await bankStore({read:false,role:"employee"})
 const review=await fixture.commerce("prepareCheckout","company_a",{providerId:SYSTEM,email:"buyer@example.test",name:"Owned Buyer",address:"1 Test Street",postal:"75001",city:"Paris",country:"fr"})
 const placed=await fixture.commerce("checkout","company_a",{providerId:SYSTEM,reviewToken:review.snapshot.checkout.reviewToken})
 assert.equal(placed.result?.orderId,"order_member")
 assert.equal(fixture.requests.some(row=>row.path.endsWith("/invitations")),false)
 assert.equal(fixture.requests.filter(row=>row.method==="POST"&&row.path.endsWith("/payment-sessions")).length,1)
 assert.equal(fixture.requests.filter(row=>row.method==="POST"&&row.path.endsWith("/complete")).length,1)
 assert.equal(fixture.requests.some(row=>row.path.includes("approval")),false)
 assert.equal(fixture.requests.some(row=>row.path.includes("starter-capabilities")||row.path.includes("lists-settings")),false)
})
test("a stale composition invalidates review consent and retains identity and the native cart",async()=>{
 const fixture=await bankStore({provider:BANK,compositionHash:"old-build"})
 const reply=await fixture.commerce("snapshot","company_a",{})
 assert.equal(reply.snapshot.customer?.id,"customer_a")
 assert.equal(reply.snapshot.cart.id,"cart_a")
 assert.equal(reply.snapshot.checkout.reviewed,false)
 await assert.rejects(fixture.commerce("checkout","company_a",{providerId:BANK,reviewToken:"review_a"}),error=>(error as Error&{status:number}).status===409)
 noPaymentEffects(fixture.requests)
})
