import test from "node:test"
import assert from "node:assert/strict"
import {serverFixture} from "./server-fixture.ts"
test("Offers from both origins stay readable when new requests and conversations are disabled",async()=>{
 const calls:{path:string;method:string}[]=[],jar=new Map<string,string>()
 const flags={canInitiate:false,enabled:false,assistance:false,messages:false,changes:false,merchant:false}
 const merchant={id:"proposal_a",origin:"merchant",revision:1,status:"published",draft_order_id:"draft_a",draft_order:{id:"draft_a",items:[],total:10,currency_code:"eur"}}
 const customer={...merchant,id:"quote_a",origin:"customer",draft_order_id:"draft_quote"}
 const base="/store/b2b"
 const fixture=await serverFixture({mode:"b2b",backend:"http://negotiation.test",key:"pk_native",region:"region_a",channel:"channel_a",secret:"proposal-fixture-secret-with-32-characters",secure:false},["sales-proposals"],{
  cookies:async()=>({get:(name:string)=>name.endsWith("_auth")?{value:"owned-auth"}:jar.has(name)?{value:jar.get(name)}:undefined,set:(name:string,value:string)=>jar.set(name,value)}),
  fetch:async(url:URL,init?:RequestInit)=>{
   const path=url.pathname,method=init?.method??"GET";calls.push({path,method})
   if(path==="/store/b2b/starter-capabilities")return Response.json({version:1,core:true,mode:"b2b_only",extensions:{sales_proposals:{installed:true,read:true,...flags}}})
   if(path==="/store/b2b/admission-settings")return Response.json({admission_settings:{registration_mode:"review",invitations_enabled:false}})
   if(path==="/store/regions/region_a")return Response.json({region:{countries:[]}})
   if(path==="/store/customers/me")return Response.json({customer:{id:"customer_a",email:"member@example.test"}})
   if(path==="/store/b2b/me/companies")return Response.json({companies:[{id:"company_a",name:"Owned Company",currency_code:"eur",buyer_id:"buyer_a",buyer_role:"member"}],count:1})
   if(path==="/store/payment-providers")return Response.json({payment_providers:[{id:"pp_system_default"}]})
   if(path===base+"/products")return Response.json({products:[],count:0})
   if(path===base+"/orders")return Response.json({orders:[],count:0})
   if(path===base+"/addresses")return Response.json({addresses:[],count:0})
   if(path===base+"/members")return Response.json({members:[],count:0})
   if(path===base+"/invitations")return Response.json({invitations:[],count:0})
   if(path===base+"/sales-proposals")return Response.json({sales_proposals:[merchant,customer],count:2})
   if(path===base+"/sales-proposals/proposal_a"&&method==="GET")return Response.json({sales_proposal:merchant})
   if(path===base+"/sales-proposals/quote_a"&&method==="GET")return Response.json({sales_proposal:customer})
   if(path===base+"/sales-proposals/proposal_a/confirm"&&method==="POST"){
    assert.deepEqual(JSON.parse(String(init?.body)),{revision:1,provider_id:"pp_system_default"})
    return Response.json({sales_proposal:{...merchant,status:"confirmed",order_id:"draft_a"},order:{id:"draft_a"}})
   }
   throw new Error("Unexpected transport: "+method+" "+path)
  },
 })
 await assert.rejects(fixture.commerce("requestQuote","company_a",{}),error=>(error as Error&{status:number}).status===403)
 const snapshot=await fixture.commerce("snapshot","company_a",{})
 assert.equal(snapshot.snapshot.quoteRequests,false)
 assert.deepEqual(Array.from(snapshot.snapshot.commercial,record=>record.id),["proposal_a","quote_a"])
 assert.equal(fixture.loadedModules.some(path=>path.includes("/features/quotation/")||path.includes("/features/approvals/")),false)
 await assert.rejects(fixture.commerce("negotiationMessages","company_a",{id:"quote_a"}),error=>(error as Error&{status:number}).status===404)
 assert.equal(calls.some(call=>call.path.endsWith("/quote_a/messages")),false)
 for(const changes of [false,true])for(const assistance of [false,true])for(const quote of [false,true]){
   Object.assign(flags,{canInitiate:quote,assistance,changes,messages:!changes,enabled:quote||assistance})
   const {snapshot:live}=await fixture.commerce("snapshot","company_a",{})
   assert.equal(live.quoteRequests,quote)
   assert.equal(live.assistance,assistance)
   assert.equal(live.commercial.length,2)
   for(const record of live.commercial)assert.equal(record.conversationActions?.includes("reviseNegotiation"),changes)
   for(const intent of ["quote","assistance"])if(!(intent==="quote"?quote:assistance))
     await assert.rejects(fixture.commerce("requestQuote","company_a",{intent}),error=>(error as Error&{status:number}).status===403)
 }
 for (const providerId of [undefined,"unsupported"]) await assert.rejects(fixture.commerce("placeOffer","company_a",{id:"proposal_a",revision:1,providerId}))
 assert.equal(calls.some(call=>call.path.endsWith("/confirm")),false)
 const placed=await fixture.commerce("placeOffer","company_a",{id:"proposal_a",revision:1,providerId:"pp_system_default"})
 assert.equal(placed.result?.orderId,"draft_a")
 assert.equal(calls.filter(call=>call.path.endsWith("/proposal_a/confirm")&&call.method==="POST").length,1)
 assert.equal(calls.some(call=>call.path.includes("approval")),false)
})

for(const retained of ["sales-proposals"])for(const action of ["reviseNegotiation","sendNegotiationMessage","cancelNegotiation"])test(`${retained} refuses ${action} for an omitted offer origin`,async()=>{
 const writes:string[]=[],base="/store/b2b",jar=new Map<string,string>()
 const record={id:"foreign_origin",origin:"unknown",revision:1,status:"published",draft_order_id:"draft_foreign",draft_order:{id:"draft_foreign",items:[],total:10,currency_code:"eur"}}
 const fixture=await serverFixture({mode:"b2b",backend:"http://negotiation.test",key:"pk_native",region:"region_a",channel:"channel_a",secret:"proposal-fixture-secret-with-32-characters",secure:false},[retained],{
  cookies:async()=>({get:(name:string)=>name.endsWith("_auth")?{value:"owned-auth"}:jar.has(name)?{value:jar.get(name)}:undefined,set:(name:string,value:string)=>jar.set(name,value)}),
  fetch:async(url:URL,init?:RequestInit)=>{
   const path=url.pathname,method=init?.method??"GET"
   if(path==="/store/b2b/starter-capabilities")return Response.json({version:1,core:true,mode:"b2b_only",extensions:{sales_proposals:{installed:true,read:true,canInitiate:false,enabled:true}}})
   if(path==="/store/b2b/admission-settings")return Response.json({admission_settings:{registration_mode:"review",invitations_enabled:false}})
   if(path==="/store/regions/region_a")return Response.json({region:{countries:[]}})
   if(path==="/store/customers/me")return Response.json({customer:{id:"customer_a",email:"buyer@example.test"}})
   if(path==="/store/b2b/me/companies")return Response.json({companies:[{id:"company_a",name:"Owned Company",currency_code:"eur",buyer_id:"buyer_a",buyer_role:"admin"}],count:1})
   if(path==="/store/payment-providers")return Response.json({payment_providers:[]})
   for(const resource of ["products","orders","addresses","members","invitations"])if(path===base+"/"+resource)return Response.json({[resource]:[],count:0})
   if(path===base+"/sales-proposals")return Response.json({sales_proposals:[],count:0})
   if(path===base+"/sales-proposals/foreign_origin"&&method==="GET")return Response.json({sales_proposal:record})
   if(path.startsWith(base+"/sales-proposals/foreign_origin/")&&method==="POST"){writes.push(path);return Response.json({sales_proposal:record})}
   throw new Error("Unexpected transport: "+method+" "+path)
  },
 })
 await assert.rejects(fixture.commerce(action,"company_a",{id:record.id,revision:1,message:"Reviewed request"}),error=>action==="sendNegotiationMessage" ? (error as Error).message==="Unsupported commerce action" : (error as Error&{status:number}).status===404)
 assert.deepEqual(writes,[],"An invalid origin must fail before any conversation mutation")
})
