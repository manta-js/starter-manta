import assert from "node:assert/strict"
import test from "node:test"
import {serverFixture} from "./server-fixture.ts"

test("Company BFF requires reviewed native delivery before deferred acceptance and forwards its version exactly",async()=>{
 const calls:{path:string;method:string;body:unknown}[]=[],jar=new Map<string,string>(),base="/store/b2b"
 const record={id:"proposal_a",origin:"merchant",revision:2,status:"published",delivery_deferred:true,draft_order_id:"draft_a",draft_order:{id:"draft_a",items:[],total:42,currency_code:"eur"}}
 let ready=false,draftVersion=7
 const delivery=()=>({revision:2,draft_version:draftVersion,shipping_addresses:[{id:"address_a",kind:"shipping",address_1:"1 Factory Street",city:"Paris",country_code:"fr"}],shipping_options:[{id:"option_a",name:"Standard",shipping_profile_id:"profile_a",shipping_profile_name:"Standard products"}],selected_shipping_address_id:"address_a",selected_shipping_option_id:ready?"option_a":null,order:{id:"draft_a",shipping_total:ready?5:0},quote_total:ready?47:42,currency_code:"eur",ready})
 const fixture=await serverFixture({mode:"b2b",backend:"http://delivery.test",key:"pk_native",region:"region_a",channel:"channel_a",secret:"proposal-fixture-secret-with-32-characters",secure:false},["sales-proposals"],{
  cookies:async()=>({get:(name:string)=>name.endsWith("_auth")?{value:"owned-auth"}:jar.has(name)?{value:jar.get(name)}:undefined,set:(name:string,value:string)=>jar.set(name,value)}),
  fetch:async(url:URL,init?:RequestInit)=>{
   const path=url.pathname,method=init?.method??"GET",body=init?.body?JSON.parse(String(init.body)):undefined;calls.push({path,method,body})
   if(path==="/store/b2b/starter-capabilities")return Response.json({version:1,core:true,mode:"b2b_only",extensions:{sales_proposals:{installed:true,read:true,canInitiate:false,enabled:true}}})
   if(path==="/store/b2b/admission-settings")return Response.json({admission_settings:{registration_mode:"review",invitations_enabled:false}})
   if(path==="/store/regions/region_a")return Response.json({region:{countries:[]}})
   if(path==="/store/customers/me")return Response.json({customer:{id:"customer_a",email:"buyer@example.test"}})
   if(path==="/store/b2b/me/companies")return Response.json({companies:[{id:"company_a",name:"Owned Company",currency_code:"eur",buyer_id:"buyer_a",buyer_role:"member"}],count:1})
   if(path==="/store/payment-providers")return Response.json({payment_providers:[]})
   for(const resource of ["products","orders","addresses","members","invitations"])if(path===base+"/"+resource)return Response.json({[resource]:[],count:0})
   if(path===base+"/sales-proposals")return Response.json({sales_proposals:[record],count:1})
   if(path===base+"/sales-proposals/proposal_a"&&method==="GET")return Response.json({sales_proposal:record})
   if(path===base+"/sales-proposals/proposal_a/checkout-delivery"){
    if(method==="POST"){assert.deepEqual(body,{revision:2,draft_version:7,shipping_option_id:"option_a"});ready=true;draftVersion=8}
    return Response.json(delivery())
   }
   if(path===base+"/sales-proposals/proposal_a/accept"&&method==="POST")return Response.json({sales_proposal:record})
   throw new Error("Unexpected transport: "+method+" "+path)
  },
 })
 await assert.rejects(fixture.commerce("updateRecord","company_a",{id:"proposal_a",status:"Accepted",revision:2,draftVersion:7}),error=>(error as Error&{status:number}).status===409)
 assert.equal(calls.filter(call=>call.path.endsWith("/accept")).length,0)
 const read=await fixture.commerce("readOfferDelivery","company_a",{id:"proposal_a"})
 assert.equal((read.result?.offerDelivery as {ready:boolean}).ready,false)
 const chosen=await fixture.commerce("setOfferDelivery","company_a",{id:"proposal_a",revision:2,draftVersion:7,shippingOptionId:"option_a",amount:0})
 assert.equal((chosen.result?.offerDelivery as {total:number}).total,47)
 await assert.rejects(fixture.commerce("updateRecord","company_a",{id:"proposal_a",status:"Accepted",revision:2,draftVersion:7}),error=>(error as Error&{status:number}).status===409)
 await fixture.commerce("updateRecord","company_a",{id:"proposal_a",status:"Accepted",revision:2,draftVersion:8})
 assert.deepEqual(calls.filter(call=>call.path.endsWith("/accept")).map(call=>call.body),[{revision:2,draft_version:8}])
 assert.equal(calls.some(call=>call.path.includes("starter-capabilities")),true)
})
