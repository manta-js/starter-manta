import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {stripTypeScriptTypes} from "node:module"
import {runInNewContext} from "node:vm"
import {createHmac,timingSafeEqual,randomUUID} from "node:crypto"
import * as mapping from "../src/lib/server/mapping.ts"
import * as review from "../src/lib/server/checkout-review.ts"
import * as company from "../src/lib/server/company-protocol.ts"
import {extensionRequest,paymentMethods} from "../src/lib/server/extension-protocol.ts"
import {effectiveCommerceMode} from "../src/lib/commerce.ts"
import {readCapabilities} from "../src/lib/server/commercial.ts"
import {purchaseIsLocked} from "../src/lib/approvals.ts"
import type {Snapshot} from "../src/lib/connected-contract"

const BANK="pp_bank-transfer_bank",SYSTEM="pp_system_default"
const source=readFileSync(new URL("../src/lib/server/commerce.ts",import.meta.url),"utf8")
const program=stripTypeScriptTypes(source.replace(/^import[^\n]*\n/gm,"").replace(/^export /gm,""),{mode:"transform"})+"\ncommerce"
function bankStore(options:{provider?:string;sessionStatus?:string;read?:boolean;member?:boolean}={}){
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
  else if(path==="/store/b2b/me/companies")result={companies:options.member===false?[]:[{id:"company_a",name:"Owned Company",currency_code:"eur",buyer_id:"buyer_a",buyer_role:"admin"}],count:options.member===false?0:1}
  else if(path==="/store/payment-providers")result={payment_providers:[{id:SYSTEM},{id:BANK}]}
  else if(path===base+"/products")result={products:[],count:0}
  else if(path===base+"/orders")result={orders:[],count:0}
  else if(path===base+"/addresses")result={addresses:[],count:0}
  else if(path===base+"/members")result={members:[],count:0}
  else if(path===base+"/invitations")result={invitations:[],count:0}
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
 const commerce=runInNewContext(program,{...mapping,...review,...company,extensionRequest,paymentMethods,effectiveCommerceMode,readCapabilities,purchaseIsLocked,createHmac,timingSafeEqual,randomUUID,Buffer,URL,Response,AbortSignal,fetch,getConfig:()=>config,cookies:async()=>({get:(name:string)=>jars.has(name)?{value:jars.get(name)}:undefined,set:(name:string,value:string)=>jars.set(name,value)})}) as (action:string,scope:string,input:Record<string,unknown>)=>Promise<{snapshot:Snapshot;result?:Record<string,unknown>}>
 return{commerce,cart,requests}
}
function noPaymentEffects(requests:Array<{method:string;path:string}>){assert.equal(requests.filter(row=>/payment|complete/.test(row.path)&&row.method!=="GET").length,0,"Bank display/proof must never initialize PSP or complete an order")}
test("a server-reviewed Bank selection exposes required proof before any payment session and survives reload",async()=>{
 const f=bankStore({provider:BANK})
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
 const f=bankStore()
 const prepared=await f.commerce("prepareCheckout","company_a",{providerId:BANK,email:"buyer@example.test",name:"Owned Buyer",address:"1 Test Street",postal:"75001",city:"Paris",country:"fr",phone:"0000000000"})
 assert.equal(prepared.snapshot.extensions?.bank?.bank_transfer_settings?.proof_required,true)
 const uploaded=await f.commerce("uploadBankProof","company_a",{filename:"proof.pdf",content_base64:Buffer.from("%PDF-1.4 owned QA proof").toString("base64")})
 assert.equal(uploaded.result?.proofSubmitted,true)
 assert.equal(uploaded.snapshot.extensions?.bank?.proofs?.[0]?.id,"proof_a")
 assert.equal((await f.commerce("snapshot","company_a",{})).snapshot.extensions?.bank?.proofs?.length,1)
 assert.equal(f.cart.payment_collection,null);assert.equal(f.cart.completed_at,null);noPaymentEffects(f.requests)
})
for(const provider of [undefined,SYSTEM,"pp_bank-transfer_unknown"])test(`no Bank fetch for unselected/nonavailable provider ${provider??"none"} or forged input`,async()=>{
 const f=bankStore({provider});const reply=await f.commerce("snapshot","company_a",{providerId:BANK})
 assert.equal(reply.snapshot.extensions?.bank,undefined);assert.equal(f.requests.some(row=>row.path==="/store/bank-transfers/carts/cart_a"),false);noPaymentEffects(f.requests)
})
test("an existing active Bank session remains readable without a selected review",async()=>{
 const f=bankStore({sessionStatus:"pending"});assert.equal((await f.commerce("snapshot","company_a",{})).snapshot.extensions?.bank?.bank_transfer_settings?.proof_required,true);noPaymentEffects(f.requests)
})
for(const status of ["canceled","error"])test(`a ${status} Bank session alone does not activate the proof panel`,async()=>{
 const f=bankStore({sessionStatus:status});assert.equal((await f.commerce("snapshot","company_a",{})).snapshot.extensions?.bank,undefined);noPaymentEffects(f.requests)
})
test("Bank read capability and Company membership remain mandatory",async()=>{
 const hidden=bankStore({provider:BANK,read:false});assert.equal((await hidden.commerce("snapshot","company_a",{})).snapshot.extensions?.bank,undefined)
 const foreign=bankStore({provider:BANK,member:false});await assert.rejects(foreign.commerce("snapshot","company_a",{}),error=>(error as Error&{status:number}).status===403)
 assert.equal(foreign.requests.some(row=>row.path.includes("bank-transfers")),false);noPaymentEffects(foreign.requests)
})
