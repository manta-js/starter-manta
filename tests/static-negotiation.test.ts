import test from "node:test"
import assert from "node:assert/strict"
import {serverFixture} from "./server-fixture.ts"
test("Sales Proposals keeps native Draft placement when Quotation and Approvals are absent",async()=>{
 const calls:{path:string;method:string}[]=[],jar=new Map<string,string>()
 const merchant={id:"proposal_a",origin:"merchant",revision:1,status:"published",draft_order_id:"draft_a",draft_order:{id:"draft_a",items:[],total:10,currency_code:"eur"}}
 const customer={...merchant,id:"quote_a",origin:"customer",draft_order_id:"draft_quote"}
 const base="/store/b2b/companies/company_a"
 const fixture=await serverFixture({mode:"b2b",backend:"http://negotiation.test",key:"pk_native",region:"region_a",channel:"channel_a",secret:"proposal-fixture-secret-with-32-characters",secure:false},["sales-proposals"],{
  cookies:async()=>({get:(name:string)=>name.endsWith("_auth")?{value:"owned-auth"}:jar.has(name)?{value:jar.get(name)}:undefined,set:(name:string,value:string)=>jar.set(name,value)}),
  fetch:async(url:URL,init?:RequestInit)=>{
   const path=url.pathname,method=init?.method??"GET";calls.push({path,method})
   if(path==="/store/b2b/admission-settings")return Response.json({admission_settings:{registration_mode:"review",invitations_enabled:false}})
   if(path==="/store/regions/region_a")return Response.json({region:{countries:[]}})
   if(path==="/store/customers/me")return Response.json({customer:{id:"customer_a",email:"member@example.test"}})
   if(path==="/store/b2b/me/companies")return Response.json({companies:[{id:"company_a",name:"Owned Company",currency_code:"eur",buyer_id:"buyer_a",buyer_role:"employee"}],count:1})
   if(path==="/store/payment-providers")return Response.json({payment_providers:[]})
   if(path===base+"/products")return Response.json({products:[],count:0})
   if(path===base+"/orders")return Response.json({orders:[],count:0})
   if(path===base+"/addresses")return Response.json({addresses:[],count:0})
   if(path===base+"/members")return Response.json({members:[],count:0})
   if(path===base+"/invitations")return Response.json({invitations:[],count:0})
   if(path===base+"/quotes")return Response.json({propositions:[merchant,customer],count:2})
   if(path===base+"/quotes/proposal_a"&&method==="GET")return Response.json({proposition:merchant})
   if(path===base+"/quotes/quote_a"&&method==="GET")return Response.json({proposition:customer})
   if(path===base+"/quotes/proposal_a/confirm"&&method==="POST"){
    assert.deepEqual(JSON.parse(String(init?.body)),{revision:1})
    return Response.json({proposition:{...merchant,status:"confirmed",order_id:"draft_a"},order:{id:"draft_a"}})
   }
   throw new Error("Unexpected transport: "+method+" "+path)
  },
 })
 await assert.rejects(fixture.commerce("requestQuote","company_a",{}),error=>(error as Error&{status:number}).status===404)
 assert.equal(calls.length,0,"An omitted initiation fails before any upstream request")
 const snapshot=await fixture.commerce("snapshot","company_a",{})
 assert.equal(snapshot.snapshot.quoteRequests,false)
 assert.deepEqual(Array.from(snapshot.snapshot.commercial,record=>record.id),["proposal_a"])
 assert.equal(fixture.loadedModules.some(path=>path.includes("/features/quotation/")||path.includes("/features/approvals/")),false)
 await assert.rejects(fixture.commerce("negotiationMessages","company_a",{id:"quote_a"}),error=>(error as Error&{status:number}).status===404)
 assert.equal(calls.some(call=>call.path.endsWith("/quote_a/messages")),false)
 const placed=await fixture.commerce("placeOffer","company_a",{id:"proposal_a",revision:1})
 assert.equal(placed.result?.orderId,"draft_a")
 assert.equal(calls.filter(call=>call.path.endsWith("/proposal_a/confirm")&&call.method==="POST").length,1)
 assert.equal(calls.some(call=>call.path.includes("approval")||call.path.includes("starter-capabilities")),false)
})

for(const retained of ["quotation","sales-proposals"])for(const action of ["reviseNegotiation","sendNegotiationMessage","cancelNegotiation"])test(`${retained} refuses ${action} for an omitted offer origin`,async()=>{
 const writes:string[]=[],base="/store/b2b/companies/company_a",jar=new Map<string,string>()
 const record={id:"foreign_origin",origin:retained==="quotation"?"merchant":"customer",revision:1,status:"published",draft_order_id:"draft_foreign",draft_order:{id:"draft_foreign",items:[],total:10,currency_code:"eur"}}
 const fixture=await serverFixture({mode:"b2b",backend:"http://negotiation.test",key:"pk_native",region:"region_a",channel:"channel_a",secret:"proposal-fixture-secret-with-32-characters",secure:false},[retained],{
  cookies:async()=>({get:(name:string)=>name.endsWith("_auth")?{value:"owned-auth"}:jar.has(name)?{value:jar.get(name)}:undefined,set:(name:string,value:string)=>jar.set(name,value)}),
  fetch:async(url:URL,init?:RequestInit)=>{
   const path=url.pathname,method=init?.method??"GET"
   if(path==="/store/b2b/admission-settings")return Response.json({admission_settings:{registration_mode:"review",invitations_enabled:false}})
   if(path==="/store/regions/region_a")return Response.json({region:{countries:[]}})
   if(path==="/store/customers/me")return Response.json({customer:{id:"customer_a",email:"buyer@example.test"}})
   if(path==="/store/b2b/me/companies")return Response.json({companies:[{id:"company_a",name:"Owned Company",currency_code:"eur",buyer_id:"buyer_a",buyer_role:"admin"}],count:1})
   if(path==="/store/payment-providers")return Response.json({payment_providers:[]})
   for(const resource of ["products","orders","addresses","members","invitations"])if(path===base+"/"+resource)return Response.json({[resource]:[],count:0})
   if(path===base+"/quotes")return Response.json({propositions:[],count:0})
   if(path===base+"/quotes/foreign_origin"&&method==="GET")return Response.json({proposition:record})
   if(path.startsWith(base+"/quotes/foreign_origin/")&&method==="POST"){writes.push(path);return Response.json({proposition:record})}
   throw new Error("Unexpected transport: "+method+" "+path)
  },
 })
 await assert.rejects(fixture.commerce(action,"company_a",{id:record.id,revision:1,message:"Reviewed request"}),error=>(error as Error&{status:number}).status===404)
 assert.deepEqual(writes,[],"An omitted origin must fail before any conversation mutation")
})
