import test from "node:test"
import assert from "node:assert/strict"
import {serverFixture} from "./server-fixture.ts"
test("B2C loads only native server handlers and never discovers or calls company APIs",async()=>{
 const requests:string[]=[]
 const fixture=await serverFixture({mode:"b2c",backend:"http://native.test",key:"pk_native",region:"region_a",channel:"channel_a",secret:"native-fixture-secret-with-32-characters",secure:false},[],{
 cookies:async()=>({get:()=>undefined,set:()=>{}}),
 fetch:async(url:URL)=>{requests.push(url.pathname);if(url.pathname==="/store/regions/region_a")return Response.json({region:{countries:[]}});if(url.pathname==="/store/payment-providers")return Response.json({payment_providers:[]});if(url.pathname==="/store/products")return Response.json({products:[],count:0});throw new Error("Unexpected native transport: "+url.pathname)},
 })
 const reply=await fixture.commerce("snapshot","personal",{})
 assert.equal(reply.snapshot.mode,"b2c")
 assert.equal(requests.some(path=>path.includes("/b2b/")||path.includes("starter-capabilities")||path.includes("lists-settings")),false)
 assert.equal(fixture.loadedModules.some(path=>/features\/(?:business|quotation|sales-proposals|approvals|purchase-rules|lists|company-credit|bank-transfer|documents)\//.test(path)),false)
 await assert.rejects(fixture.commerce("requestQuote","personal",{}),error=>(error as Error&{status:number}).status===404)
})
