import test from "node:test"
import assert from "node:assert/strict"
import {parseOfferDelivery} from "../src/features/negotiation/delivery.ts"
import {createActions} from "../src/features/negotiation/actions.ts"
import type {ClientActionContext} from "../src/features/client-context"
import type {CommercialRecord} from "../src/lib/data"

const proposal = {id:"p",company:"a",revision:2,draftOrderId:"draft",deliveryDeferred:true,status:"Ready to accept",allowedActions:["accept"],total:408} as CommercialRecord
const raw = {revision:2,draft_version:8,order:{id:"draft",shipping_total:5},currency_code:"eur",checkout_total:413,ready:true,shipping_addresses:[{id:"addr"}],selected_shipping_address_id:"addr",selected_shipping_option_id:"std",shipping_options:[{id:"std",name:"Standard",shipping_profile_id:"pf",amount:5},{id:"free",name:"Pickup",shipping_profile_id:"pf",amount:0},{id:"calc",shipping_profile_id:"pf"}]}
const delivery = parseOfferDelivery(raw,proposal)
test("delivery preserves each server price, including zero, without fabricating a calculated price",()=>{
 assert.deepEqual(delivery.options.map(o=>o.amount),[5,0,undefined])
 assert.throws(()=>parseOfferDelivery({...raw,shipping_options:[{...raw.shipping_options[0],amount:-5}]},proposal))
})
const accepted = {...proposal,status:"Accepted",acceptance:{revision:2,id:"ack",acceptedAt:"today"},acceptedTotal:413,placementActions:["place"]} as CommercialRecord
function setup(next=accepted){
 const calls:string[]=[]
 const actions=createActions({current:{commercial:[proposal]},getScope:()=>"a",href:(s:string)=>s,go:(s:string)=>calls.push(s),mutate:async(action:string,input:Record<string,unknown>)=>{
 calls.push(action)
 if(action==="updateRecord"){
 assert.equal(input.draftVersion,8)
 return {snapshot:{commercial:[next]}}
 }
 assert.equal(input.providerId,"pp_system_default")
 return {result:{orderId:"draft"}}
 }} as unknown as ClientActionContext)
 return {calls,submit:(method="pp_system_default")=>actions.placeOffer("p",2,{delivery,total:413},method)}
}
test("a single explicit submission accepts the reviewed version, then places its order",async()=>{
 const {submit,calls}=setup()
 await submit()
 assert.deepEqual(calls,["updateRecord","placeOffer","/orders/draft"])
})
test("after acceptance, mismatch or missing authority stops conversion",async()=>{
 for(const delta of [{revision:3},{acceptedTotal:415},{placementActions:[]},{company:"b"},{draftOrderId:"other"},{paymentOptions:[{}]}]){
 const {submit,calls}=setup({...accepted,...delta})
 await assert.rejects(submit)
 assert.deepEqual(calls,["updateRecord"])
 }
})

test("a positive checkout never accepts silently without a supported payment method",async()=>{
 const {submit,calls}=setup()
 for(const method of ["","fake"])await assert.rejects(submit(method))
 assert.deepEqual(calls,[])
})
