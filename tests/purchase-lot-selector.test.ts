import test from 'node:test'
import assert from 'node:assert/strict'
import {variantQuantityState} from '../src/lib/commerce.ts'
import {listRequest} from '../src/lib/server/lists-protocol.ts'
test('a buyer selects whole lots even when an existing cart has a legacy invalid quantity',()=>{
 const cart=[{variantId:'variant_a',quantity:5}]
 assert.equal(variantQuantityState('variant_a',6,cart,7).canAdd,false)
 assert.equal(variantQuantityState('variant_a',6,cart,1).initialQuantity,6)
 assert.equal(variantQuantityState('variant_a',6,[],6).canAdd,true)
 assert.equal(variantQuantityState('variant_a',6,[],12).canAdd,true)
 assert.equal(variantQuantityState('variant_a',6,[],7).canAdd,false)
})
test('personal wishlist cannot request the merchant product list catalogue',()=>{
 assert.throws(()=>listRequest('personal','templates'))
 assert.equal(listRequest('company_a','templates').path,'/store/b2b/companies/company_a/list-templates')
})
