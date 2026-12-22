import test from "node:test"
import assert from "node:assert/strict"
import {serverFixture} from "./server-fixture.ts"

for(const intent of ["quote","assistance"])test("Business cart transfer sends only its reviewed fingerprint and clears the matching cart for "+intent,async()=>{
 const base="/store/b2b",jar=new Map<string,string>()
 const fingerprint="a".repeat(64),key="26403d25-0212-45fa-b5db-ad6407f09397"
 const cart={id:"cart_a",currency_code:"eur",items:[],subtotal:42,tax_total:0,shipping_total:0,total:42}
 const writes:unknown[]=[]
 let eligible=false
 const fixture=await serverFixture({mode:"b2b",backend:"http://store.test",key:"pk_test",region:"r",channel:"c",secret:"transfer-test-secret-at-least-32-characters",secure:false},["sales-proposals"],{
  cookies:async()=>({get:(name:string)=>name.endsWith("_auth")?{value:"owned-auth"}:jar.has(name)?{value:jar.get(name)}:undefined,set:(name:string,value:string)=>jar.set(name,value)}),
  fetch:async(url:URL,init:RequestInit)=>{
   const path=url.pathname
   if(path.startsWith(base+"/sales-proposals") || path.startsWith(base+"/carts")) {
    assert.equal(new Headers(init.headers).get("X-Manta-Company-Id"), "acme")
    assert.equal(init.cache,"no-store")
    assert.equal(url.searchParams.has("company_id"),false)
   }
   if(path==="/store/b2b/starter-capabilities")return Response.json({version:1,core:true,mode:"b2b_only",extensions:{sales_proposals:{installed:true,read:true,canInitiate:intent==="quote",assistance:intent==="assistance",enabled:true}}})
   if(path==="/store/b2b/admission-settings")return Response.json({admission_settings:{registration_mode:"review",invitations_enabled:false}})
   if(path==="/store/regions/r")return Response.json({region:{countries:[]}})
   if(path==="/store/customers/me")return Response.json({customer:{id:"alex",email:"alex@example.test"}})
   if(path==="/store/b2b/me/companies")return Response.json({companies:[{id:"acme",name:"Acme",currency_code:"eur",buyer_id:"buyer",buyer_role:"member"}],count:1})
   if(path==="/store/payment-providers")return Response.json({payment_providers:[]})
   for(const resource of ["products","orders","addresses","members","invitations"])if(path===base+"/"+resource)return Response.json({[resource]:[],count:0})
   if(path===base+"/carts"||path===base+"/carts/cart_a")return Response.json({cart})
   if(path===base+"/sales-proposals/transfer-preview"){
    assert.equal(url.searchParams.get("cart_id"),cart.id)
    return Response.json({cart_id:cart.id,fingerprint,eligible})
   }
   if(path===base+"/sales-proposals"&&init.method==="POST"){
    writes.push({key:new Headers(init.headers).get("Idempotency-Key"),body:JSON.parse(String(init.body))})
    return Response.json({transfer:{status:"completed"},cart_pointer:{cart_id:cart.id,action:"compare_and_clear"}},{status:201})
   }
   if(path===base+"/sales-proposals")return Response.json({sales_proposals:[],count:0})
   throw Error(path)
  }
 })
 await fixture.commerce("ensureCart","acme",{})
 const request={intent,key,title:"Team shirts",message:"Can you help?",fingerprint:"ignored"}
 await assert.rejects(fixture.commerce("requestQuote","acme",{...request,intent:intent==="quote"?"assistance":"quote"}),{status:403})
 await assert.rejects(fixture.commerce("requestQuote","acme",request),{status:409})
 assert.deepEqual(writes,[])
 eligible=true
 const response=await fixture.commerce("requestQuote","acme",request)
 assert.deepEqual(writes,[{key,body:{intent,cart_id:cart.id,expected_fingerprint:fingerprint,message:"Team shirts\nCan you help?"}}])
 assert.notEqual(response.snapshot.cart.id,cart.id)
})
