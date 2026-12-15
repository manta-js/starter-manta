import assert from "node:assert/strict"
import test from "node:test"
import {companyRequest} from "../src/lib/server/company-protocol.ts"
import {mapNegotiation} from "../src/lib/server/mapping.ts"

test("deferred delivery is explicit and applies only to newly marked merchant proposals",()=>{
 const offer={id:"proposal_a",origin:"merchant",revision:2,status:"published",delivery_deferred:true,draft_order:{id:"draft_a",items:[],total:42}}
 assert.equal(mapNegotiation(offer,"company_a").deliveryDeferred,true)
 assert.equal(mapNegotiation({...offer,delivery_deferred:undefined},"company_a").deliveryDeferred,false)
 assert.equal(mapNegotiation({...offer,origin:"customer"},"company_a").deliveryDeferred,false)
})
test("delivery checkout reads use the buyer Company and exact proposition route",()=>{
 assert.deepEqual(companyRequest("company_a","offerDelivery",{negotiationId:"proposal_a"}),{path:"/store/b2b/companies/company_a/propositions/proposal_a/checkout-delivery",method:"GET"})
 assert.throws(()=>companyRequest("company_a","offerDelivery",{negotiationId:"../foreign"}))
})
test("delivery checkout submits only observed versions and native selected identifiers",()=>{
 assert.deepEqual(companyRequest("company_a","setOfferDelivery",{negotiationId:"proposal_a",revision:2,draftVersion:7,shippingAddressId:"address_a"}),{path:"/store/b2b/companies/company_a/propositions/proposal_a/checkout-delivery",method:"POST",body:{revision:2,draft_version:7,shipping_address_id:"address_a"}})
 assert.deepEqual(companyRequest("company_a","setOfferDelivery",{negotiationId:"proposal_a",revision:2,draftVersion:8,shippingOptionId:"option_a",amount:0,price:0,data:{amount:0}}).body,{revision:2,draft_version:8,shipping_option_id:"option_a"})
 for(const draftVersion of [undefined,0,NaN])assert.throws(()=>companyRequest("company_a","setOfferDelivery",{negotiationId:"proposal_a",revision:2,draftVersion,shippingOptionId:"option_a"}))
 assert.throws(()=>companyRequest("company_a","setOfferDelivery",{negotiationId:"proposal_a",revision:2,draftVersion:8,shippingOptionId:"../foreign"}))
})

test("deferred acceptance forwards the exact reviewed native version, legacy acceptance stays unchanged",()=>{
 assert.deepEqual(companyRequest("company_a","acceptNegotiation",{negotiationId:"proposal_a",revision:2,draftVersion:9}).body,{revision:2,draft_version:9})
 assert.deepEqual(companyRequest("company_a","acceptNegotiation",{negotiationId:"proposal_a",revision:2}).body,{revision:2})
 assert.throws(()=>companyRequest("company_a","acceptNegotiation",{negotiationId:"proposal_a",revision:2,draftVersion:0}))
})

test("multi-profile delivery uses native option identifiers without ambiguous singular selection",()=>{
 assert.deepEqual(companyRequest("company_a","setOfferDelivery",{negotiationId:"proposal_a",revision:2,draftVersion:7,shippingOptionIds:["option_a","option_b"]}).body,{revision:2,draft_version:7,shipping_option_ids:["option_a","option_b"]})
 for(const ids of [[],["option_a","option_a"],["../foreign"]])assert.throws(()=>companyRequest("company_a","setOfferDelivery",{negotiationId:"proposal_a",revision:2,draftVersion:7,shippingOptionIds:ids}))
 assert.throws(()=>companyRequest("company_a","setOfferDelivery",{negotiationId:"proposal_a",revision:2,draftVersion:7,shippingOptionId:"option_a",shippingOptionIds:["option_b"]}))
})
