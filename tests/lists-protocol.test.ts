import test from 'node:test'
import assert from 'node:assert/strict'
import {listRequest} from '../src/lib/server/lists-protocol.ts'
const request=(scope:string,operation:string,input:Record<string,unknown>={})=>listRequest(scope,operation,input)
test('personal and Company lists have explicit owners and bounded pages',()=>{
 assert.deepEqual(request('personal','index',{offset:20}),{path:'/store/lists',method:'GET',query:{context:'personal',limit:20,offset:20}})
 assert.deepEqual(request('company_a','templates'),{path:'/store/b2b/companies/company_a/list-templates',method:'GET',query:{limit:20,offset:0}})
 assert.throws(()=>request('company_a','index',{offset:-1}))
 assert.throws(()=>request('company_a','index',{offset:0.5}))
})
test('list writes use native variant identities and positive integral quantities',()=>{
 assert.deepEqual(request('company_a','addItem',{listId:'list_a',variantId:'variant_blue',quantity:32}),{path:'/store/b2b/companies/company_a/lists/list_a/items',method:'POST',body:{variant_id:'variant_blue',quantity:32}})
 assert.throws(()=>request('company_a','addItem',{listId:'list_a',variantId:'variant_blue',quantity:1.5}))
 assert.throws(()=>request('personal','create',{title:' '}))
 assert.equal(request('personal','create',{title:' Monthly order '}).body?.title,'Monthly order')
})
test('templates copy independently or transfer an explicit selection to the current native cart',()=>{
 assert.deepEqual(request('company_a','copy',{listId:'template_a',title:'Spring'}),{path:'/store/b2b/companies/company_a/lists/template_a/copy',method:'POST',body:{title:'Spring'}})
 assert.deepEqual(request('company_a','cart',{listId:'template_a',cartId:'cart_signed',itemIds:['item_a'],intentId:'139e9a1d-6908-4378-ae27-685d4aecc7fb'}),{path:'/store/b2b/companies/company_a/lists/template_a/cart-intents',method:'POST',body:{intent_id:'139e9a1d-6908-4378-ae27-685d4aecc7fb',cart_id:'cart_signed',item_ids:['item_a']}})
 assert.throws(()=>request('company_a','cart',{listId:'template_a',cartId:'cart_signed',intentId:'139e9a1d-6908-4378-ae27-685d4aecc7fb',itemIds:[]}))
 assert.throws(()=>request('company_a','cart',{listId:'template_a',cartId:'cart_signed',intentId:'139e9a1d-6908-4378-ae27-685d4aecc7fb',itemIds:['a','a']}))
})
test('unknown operations, resource paths and unbounded selections fail before network',()=>{
 assert.throws(()=>request('https://evil.test','index'))
 assert.throws(()=>request('company_a','https://evil.test'))
 assert.throws(()=>request('personal','detail',{listId:'../secret'}))
 assert.throws(()=>request('company_a','cart',{listId:'a',cartId:'b',itemIds:Array.from({length:101},(_,i)=>'item_'+i)}))
})
