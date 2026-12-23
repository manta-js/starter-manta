import test from "node:test"
import assert from "node:assert/strict"
import {cartStripeSecret, stripeSecret} from "../src/lib/server/stripe-session.ts"
import {paymentMethods} from "../src/lib/server/native-payment.ts"
import {createActions} from "../src/features/negotiation/actions.ts"
import type {ClientActionContext} from "../src/features/client-context"

const providerId="pp_stripe_stripe"
const secret="pi_fake_secret_example"
const session={id:"ps_1",provider_id:providerId,status:"pending",data:{client_secret:secret}}

test("card checkout requires both a configured test key and a regional Stripe provider",t=>{
 const key=process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
 t.after(()=>{if(key===undefined)delete process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;else process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=key})
 const providers={payment_providers:[{id:"pp_system_default"},{id:providerId}]}
 for(const invalid of ["","pk_live_example","sk_test_example"]){
   process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=invalid
   assert.deepEqual(paymentMethods(providers,true).map(m=>m.kind),["test"])
 }
 process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_example"
 assert.deepEqual(paymentMethods(providers,false).map(m=>m.kind),["test","stripe"])
 assert.deepEqual(paymentMethods({},true),[])
})

test("only one active Stripe session can supply the client secret",()=>{
 for(const status of ["pending","requires_more","error"])
   assert.equal(cartStripeSecret({payment_sessions:[{...session,status}]}),secret)
 for(const payment_sessions of [[],[session,session],[{...session,provider_id:"pp_system_default"}],[{...session,status:"authorized"}],[{...session,status:"processing"}]])
   assert.equal(cartStripeSecret({payment_sessions}),undefined)
 assert.equal(stripeSecret({...session,data:{client_secret:"invalid"}}),undefined)
 assert.equal(stripeSecret({data:session.data}),undefined)
})

test("proposal checkout finalizes once after confirmation in the same workspace",async()=>{
 for(const outcome of ["success","decline","change company"]){
   let scope="a"
   const events:string[]=[]
   const actions=createActions({getScope:()=>scope,href:(url:string)=>url,go:(url:string)=>events.push(url),
     mutate:async (action:string,input:Record<string,unknown>)=>{
       assert.equal(action,"placeOffer")
       assert.equal(input.providerId,providerId)
       assert.equal(input.revision,3)
       events.push(input.stripeConfirmed?"finalize":"start")
       return {result:input.stripeConfirmed?{orderId:"one"}:{pending:true,stripeClientSecret:secret}}
     }} as unknown as ClientActionContext)
   const attempt=actions.placeOffer("proposal",3,undefined,providerId,async value=>{
     assert.equal(value,secret)
     events.push("confirm")
     if(outcome==="decline")throw new Error("declined")
     if(outcome==="change company")scope="b"
   })
   if(outcome==="success"){
     await attempt
     assert.deepEqual(events,["start","confirm","finalize","/orders/one"])
   }else{
     await assert.rejects(attempt)
     assert.deepEqual(events,["start","confirm"])
   }
 }
})

import {stripeFingerprint} from "../src/lib/server/checkout-review.ts"

test("cart authentication permits a webhook status update only within the reviewed payment",()=>{
 const cart={id:"cart",total:123,payment_collection:{payment_sessions:[session]}}
 const signature=stripeFingerprint(cart)
 const payment=(patch:Record<string,unknown>)=>({...cart,payment_collection:{payment_sessions:[{...session,...patch}]}})
 assert.equal(stripeFingerprint(payment({status:"authorized"})),signature)
 for(const change of [{id:"other"},{provider_id:"pp_system_default"},{amount:100},{currency_code:"cad"}])
   assert.notEqual(stripeFingerprint(payment(change)),signature)
 assert.notEqual(stripeFingerprint({...cart,total:200}),signature)
})
