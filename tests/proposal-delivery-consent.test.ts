import assert from "node:assert/strict"
import test from "node:test"
import {mapNegotiation} from "../src/lib/server/mapping.ts"
import {parseOfferDelivery,offerDeliveryReady} from "../src/features/negotiation/delivery.ts"
const raw={revision:2,draft_version:7,shipping_addresses:[{id:"address_a",kind:"shipping",address_1:"1 Factory Street",city:"Paris",country_code:"fr"}],shipping_options:[{id:"option_a",name:"Standard",shipping_profile_id:"profile_a",shipping_profile_name:"Standard products"}],selected_shipping_address_id:"address_a",selected_shipping_option_id:"option_a",order:{id:"draft_a",shipping_total:5},quote_total:"47.00",currency_code:"eur",ready:true}
const record=mapNegotiation({id:"proposal_a",origin:"merchant",revision:2,status:"published",delivery_deferred:true,draft_order:{id:"draft_a",items:[],total:42}},"company_a")
test("native delivery totals and observed versions control consent",()=>{
 const observation=parseOfferDelivery(raw,record)
 assert.equal(observation.total,47)
 assert.equal(observation.shippingTotal,5)
 assert.equal(observation.draftVersion,7)
 assert.equal(offerDeliveryReady(record,observation),true)
 assert.equal(offerDeliveryReady(record,null),false)
 assert.equal(offerDeliveryReady(record,{...observation,ready:false}),false)
 assert.equal(offerDeliveryReady({...record,revision:3},observation),false)
 assert.equal(offerDeliveryReady({...record,draftOrderId:"foreign"},observation),false)
 assert.equal(offerDeliveryReady({...record,deliveryDeferred:false},null),true)
})
test("missing choices, foreign drafts and unavailable prices cannot authorize acceptance",()=>{
 for(const input of [{...raw,order:{id:"foreign"}},{...raw,quote_total:""},{...raw,quote_total:"NaN"},{...raw,revision:3},{...raw,draft_version:0},{...raw,selected_shipping_address_id:"foreign"}])assert.throws(()=>parseOfferDelivery(input,record))
 const pending=parseOfferDelivery({...raw,ready:false,selected_shipping_option_id:null},record)
 assert.equal(offerDeliveryReady(record,pending),false)
})

test("multiple native profiles retain one choice per shipment and all selected native IDs",async()=>{
 const {deliveryProfiles,selectDeliveryOption}=await import("../src/features/negotiation/delivery.ts")
 const view=parseOfferDelivery({...raw,shipping_options:[...raw.shipping_options,{id:"option_b",name:"Large delivery",shipping_profile_id:"profile_b",shipping_profile_name:"Large products"},{id:"option_c",name:"Express",shipping_profile_id:"profile_a",shipping_profile_name:"Standard products"}],selected_shipping_option_ids:["option_a","option_b"]},record)
 assert.equal(deliveryProfiles(view).length,2)
 assert.equal(deliveryProfiles(view)[1].name,"Large products")
 assert.deepEqual(selectDeliveryOption(view,view.selectedOptionIds,"option_c"),["option_b","option_c"])
 assert.throws(()=>selectDeliveryOption(view,[],"foreign"))
})

test("backend readiness also covers native offers that need no physical delivery",()=>{
 const view=parseOfferDelivery({...raw,shipping_options:[],shipping_addresses:[],selected_shipping_option_id:null,selected_shipping_option_ids:[],selected_shipping_address_id:null,order:{id:"draft_a",shipping_total:0}},record)
 assert.equal(offerDeliveryReady(record,view),true)
})
