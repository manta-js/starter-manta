import test from "node:test"
import assert from "node:assert/strict"
import {cartLineIntentId,cartLineIntentRequest,cartLineIntentStatus} from "../src/lib/server/cart-line-intent.ts"
const intent="20f551db-84f4-4a81-b60a-35baf3355ed5",items=[{variant_id:"variant_1",quantity:2}]
test("one add intent uses the native durable endpoint and retains its key across transport replays",()=>{
 const expected={path:"/store/carts/cart_1/line-item-intents",method:"POST",body:{intent_id:intent,items}}
 assert.deepEqual(cartLineIntentRequest("cart_1",items,intent),expected)
 assert.deepEqual(cartLineIntentRequest("cart_1",items,intent),expected)
 assert.equal(cartLineIntentId(intent),intent)
})
test("Company additions preserve the scoped route, batch and stable intent",()=>{
 assert.deepEqual(cartLineIntentRequest("cart_1",items,intent,"company_1"),{path:"/store/b2b/companies/company_1/carts/cart_1/line-item-intents",method:"POST",body:{intent_id:intent,items}})
})
test("invalid intent, quantity and upstream path cannot become a cart write",()=>{
 for(const value of [undefined,"","not-an-intent",42])assert.throws(()=>cartLineIntentId(value))
 for(const quantity of [0,-1,1.5,NaN,10001])assert.throws(()=>cartLineIntentRequest("cart_1",[{variant_id:"variant_1",quantity}],intent))
 assert.throws(()=>cartLineIntentRequest("../cart_1",items,intent))
 assert.throws(()=>cartLineIntentRequest("cart_1",[],intent))
 assert.throws(()=>cartLineIntentRequest("cart_1",items,intent,"../foreign"))
})
test("a pending native workflow is not a completed add and responses must match the current cart and intent",()=>{
 assert.equal(cartLineIntentStatus({intent_id:intent,status:"pending"},intent,"cart_1"),"pending")
 assert.equal(cartLineIntentStatus({intent_id:intent,status:"completed",cart:{id:"cart_1"}},intent,"cart_1"),"completed")
 for(const response of [{cart:{id:"cart_1"}},{intent_id:intent,status:"completed",cart:{id:"foreign"}},{intent_id:"foreign",status:"completed",cart:{id:"cart_1"}},{intent_id:intent,status:"complete",cart:{id:"cart_1"}}])assert.throws(()=>cartLineIntentStatus(response,intent,"cart_1"))
})
