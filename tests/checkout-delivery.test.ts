import test from 'node:test'
import assert from 'node:assert/strict'
import * as review from '../src/lib/server/checkout-review.ts'
const delivery=(input:Record<string,unknown>,fallback?:string)=>review.checkoutDeliveryFingerprint(input,fallback)
const reusable=(stored:Record<string,unknown>|undefined,cart:Record<string,unknown>,input:Record<string,unknown>)=>review.canReuseCheckoutReview(stored,cart,input)
const input={email:'buyer@example.test',name:'Alex Martin',address:'1 rue Test',postal:'59000',city:'Lille',country:'fr',phone:'123',shippingOptionId:'ship_a'}
const cart={id:'cart_a',total:120,shipping_total:20,tax_total:20,items:[{id:'item_a',variant_id:'variant_a',quantity:2,unit_price:50}]}
test('delivery review is independent of payment choice and client-supplied amounts',()=>{
 assert.equal(delivery({...input,providerId:'pp_system_default',total:'0'}),delivery({...input,providerId:'pp_bank-transfer_bank',total:'999'}))
 assert.equal(delivery({...input,shippingOptionId:undefined},'ship_a'),delivery(input))
 for(const field of Object.keys(input))assert.notEqual(delivery({...input,[field]:'different'}),delivery(input),field)
})
test('an approved cart can reuse only its exact server-signed delivery and native facts',()=>{
 const stored={commercialFingerprint:review.checkoutCommercialFingerprint(cart),fingerprint:review.checkoutFingerprint(cart),deliveryFingerprint:delivery(input),selectedShippingOptionId:'ship_a'}
 assert.equal(reusable(stored,cart,input),true)
 assert.equal(reusable(stored,{...cart,payment_collection:{payment_sessions:[{id:"session_a",provider_id:"pp_system_default",status:"pending"}]}},input),true)
 assert.equal(reusable(stored,{...cart,total:121},input),false)
 assert.equal(reusable(stored,cart,{...input,address:'2 rue Test'}),false)
 assert.equal(reusable({...stored,deliveryFingerprint:undefined},cart,input),false)
 assert.equal(reusable(undefined,cart,input),false)
})
