import test from "node:test"
import assert from "node:assert/strict"
import {serverFixture} from "./server-fixture.ts"
type Options={personal:boolean;company:boolean;templates:boolean}
const intentId="7a709f2d-c918-47c9-a921-a998c23e7eef"
async function fixture(lists:Options,sourceScope:"personal"|"company"|"template"="company"){
 const calls:{path:string;method:string}[]=[],jar=new Map<string,string>(),base="/store/b2b/companies/company_a"
 const cart={id:"cart_a",items:[],total:0,subtotal:0,tax_total:0,shipping_total:0,currency_code:"eur"}
 const record={id:"list_a",scope:sourceScope,title:"Owned selection",items:[]}
 const loaded=await serverFixture({mode:"mixed",backend:"http://lists.test",key:"pk_native",region:"region_a",channel:"channel_a",secret:"lists-fixture-secret-with-32-characters",secure:false},["lists"],{
  cookies:async()=>({get:(name:string)=>name.endsWith("_auth")?{value:"owned-auth"}:jar.has(name)?{value:jar.get(name)}:undefined,set:(name:string,value:string)=>jar.set(name,value)}),
  fetch:async(url:URL,init?:RequestInit)=>{
   const path=url.pathname,method=init?.method??"GET";calls.push({path,method})
   if(path==="/store/b2b/admission-settings")return Response.json({admission_settings:{registration_mode:"review",invitations_enabled:false}})
   if(path==="/store/regions/region_a")return Response.json({region:{countries:[]}})
   if(path==="/store/customers/me")return Response.json({customer:{id:"customer_a",email:"buyer@example.test"}})
   if(path==="/store/b2b/me/companies")return Response.json({companies:[{id:"company_a",name:"Owned Company",currency_code:"eur",buyer_id:"buyer_a",buyer_role:"admin"}],count:1})
   if(path==="/store/payment-providers")return Response.json({payment_providers:[]})
   if(path==="/store/b2b/admission-requests")return Response.json({admission_requests:[],count:0})
   if(path==="/store/products")return Response.json({products:[],count:0})
   if(path==="/store/orders")return Response.json({orders:[],count:0})
   if(path==="/store/customers/me/addresses")return Response.json({addresses:[],count:0})
   for(const resource of ["products","orders","addresses","members","invitations"])if(path===base+"/"+resource)return Response.json({[resource]:[],count:0})
   if((path==="/store/carts"||path===base+"/carts")&&method==="POST")return Response.json({cart})
   if((path==="/store/carts/cart_a"||path===base+"/carts/cart_a")&&method==="GET")return Response.json({cart})
   if(path.endsWith("/lists/list_a")&&method==="GET")return Response.json({list:record})
   if(path.endsWith("/list-templates")&&method==="GET")return Response.json({lists:[record],count:1,offset:0,limit:20})
   if(path.endsWith("/lists")&&method==="GET")return Response.json({lists:[record],count:1,offset:0,limit:20})
   if(path.endsWith("/cart-intents")&&method==="POST")return Response.json({intent_id:intentId,status:"completed",cart})
   if(path.includes("/lists")&&["POST","DELETE"].includes(method))return Response.json({list:record})
   throw new Error("Unexpected transport: "+method+" "+path)
  },
 },{lists})
 return {...loaded,calls}
}
const upfront=[
 {name:"personal creation",lists:{personal:false,company:true,templates:true},scope:"personal",action:"lists",input:{operation:"create",values:{title:"Private"}}},
 {name:"company index",lists:{personal:true,company:false,templates:true},scope:"company_a",action:"lists",input:{operation:"index",values:{}}},
 {name:"template catalogue",lists:{personal:true,company:true,templates:false},scope:"company_a",action:"lists",input:{operation:"templates",values:{}}},
 {name:"personal template context",lists:{personal:true,company:true,templates:true},scope:"personal",action:"lists",input:{operation:"templates",values:{}}},
 {name:"copy without an owned destination",lists:{personal:true,company:false,templates:true},scope:"company_a",action:"lists",input:{operation:"copy",values:{listId:"list_a",title:"Independent copy"}}},
 {name:"personal cart transfer",lists:{personal:false,company:true,templates:true},scope:"personal",action:"listCart",input:{listId:"list_a",intentId}},
 {name:"company cart transfer with both options absent",lists:{personal:true,company:false,templates:false},scope:"company_a",action:"listCart",input:{listId:"list_a",intentId}},
]
for(const scenario of upfront)test(`local Lists options refuse ${scenario.name} before any upstream transport`,async()=>{
 const f=await fixture(scenario.lists)
 await assert.rejects(f.commerce(scenario.action,scenario.scope,scenario.input),error=>(error as Error&{status:number}).status===404)
 assert.deepEqual(f.calls,[])
})
for(const operation of ["detail","copy","cart"])test(`an omitted template refuses ${operation} before mutation or cart creation`,async()=>{
 const f=await fixture({personal:true,company:true,templates:false},"template")
 await assert.rejects(f.commerce(operation==="cart"?"listCart":"lists","company_a",operation==="cart"?{listId:"list_a",intentId}:{operation,values:{listId:"list_a",title:"Copy"}}),error=>(error as Error&{status:number}).status===404)
 assert.equal(f.calls.filter(call=>call.path.endsWith("/lists/list_a")&&call.method==="GET").length,1,"Read the authorized resource before classifying its server-owned scope")
 assert.equal(f.calls.some(call=>call.method!=="GET"),false)
})
test("template-only company access retains its catalogue and cart transfer",async()=>{
 const f=await fixture({personal:false,company:false,templates:true},"template")
 const listing=await f.commerce("lists","company_a",{operation:"templates",values:{}})
 assert.ok(listing.result?.payload)
 const transfer=await f.commerce("listCart","company_a",{listId:"list_a",intentId})
 assert.equal(transfer.result?.listTransferred,true)
 assert.equal(f.calls.filter(call=>call.path.endsWith("/cart-intents")&&call.method==="POST").length,1)
})
test("enabled personal lists retain their independent native creation path",async()=>{
 const f=await fixture({personal:true,company:false,templates:false},"personal")
 await f.commerce("lists","personal",{operation:"create",values:{title:"Private"}})
 assert.equal(f.calls.filter(call=>call.path==="/store/lists"&&call.method==="POST").length,1)
})
