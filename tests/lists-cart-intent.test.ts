import test from 'node:test'
import assert from 'node:assert/strict'
import {listRequest} from '../src/lib/server/lists-protocol.ts'
const intent='139e9a1d-6908-4378-ae27-685d4aecc7fb'
test('Company list selection carries a stable intent on the protected transfer route',()=>{
 const input={listId:'list_a',cartId:'cart_signed',itemIds:['item_b','item_a'],intentId:intent}
 const one=listRequest('company_a','cart',input),replay=listRequest('company_a','cart',input)
 assert.deepEqual(one,{path:'/store/b2b/companies/company_a/lists/list_a/cart-intents',method:'POST',body:{intent_id:intent,cart_id:'cart_signed',item_ids:['item_b','item_a']}})
 assert.deepEqual(replay,one)
})
test('Personal full transfer carries its own intent and explicit personal context',()=>{
 assert.deepEqual(listRequest('personal','cart',{listId:'list_a',cartId:'cart_signed',intentId:intent}),{path:'/store/lists/list_a/cart-intents',method:'POST',body:{intent_id:intent,cart_id:'cart_signed'},query:{context:'personal'}})
})
test('Missing or malformed transfer intents fail before issuing a write',()=>{
 for(const intentId of [undefined,'',42,'not-a-uuid','139e9a1d-6908-1378-ae27-685d4aecc7fb'])assert.throws(()=>listRequest('personal','cart',{listId:'list_a',cartId:'cart_signed',intentId}))
})
test('A new explicit list transfer changes only the business intent',()=>{
 const common={listId:'list_a',cartId:'cart_signed',itemIds:['item_a']}
 const first=listRequest('company_a','cart',{...common,intentId:intent})
 const second=listRequest('company_a','cart',{...common,intentId:'33069229-91db-43e8-869f-81b8104ab60e'})
 assert.notEqual(first.body?.intent_id,second.body?.intent_id)
 assert.equal(first.body?.cart_id,second.body?.cart_id)
})
