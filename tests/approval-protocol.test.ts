import test from 'node:test'
import assert from 'node:assert/strict'
import {approvalRequest} from '../src/lib/server/approval-protocol.ts'
import * as navigation from '../src/lib/auth-navigation.ts'
const request=(scope:string,operation:string,input:Record<string,unknown>={})=>approvalRequest(scope,operation,input)
test('approval requests remain Company-scoped and paginated on the server',()=>{
 assert.deepEqual(request('company_a','index',{offset:20,status:'pending'}),{path:'/store/b2b/approvals',method:'GET',query:{limit:20,offset:20,status:'pending'}})
 assert.throws(()=>request('personal','index'))
 assert.throws(()=>request('company_a','index',{offset:-1}))
 assert.throws(()=>request('company_a','index',{status:'paid'}))
})
test('submission and decisions never send client totals or role grants',()=>{
 assert.deepEqual(request('company_a','request',{cartId:'cart_signed',amount:'0',role:'admin'}),{path:'/store/b2b/approvals',method:'POST',body:{cart_id:'cart_signed'}})
 assert.deepEqual(request('company_a','cart',{cartId:'cart_signed'}),{path:'/store/b2b/carts/cart_signed/approval',method:'GET'})
 for(const status of ['approved','rejected','invalidated'])assert.deepEqual(request('company_a','decide',{approvalId:'approval_a',status}),{path:'/store/b2b/approvals/approval_a',method:'POST',body:{status}})
 assert.throws(()=>request('company_a','decide',{approvalId:'approval_a',status:'consumed'}))
})
test('monthly limits preserve exact decimal strings and reject nondecimal or unsafe values',()=>{
 const limit='500.123456789012'
 assert.deepEqual(request('company_a','setPolicy',{buyerId:'buyer_a',currencyCode:'eur',mode:"monthly",limit}),{path:'/store/b2b/approval-policies',method:'POST',body:{buyer_id:'buyer_a',currency_code:'eur',mode:"monthly",limit}})
 for(const limit of [500,-1,'-1','1e3','1.1234567890123','1.123456789012345678901','Infinity',''])assert.throws(()=>request('company_a','setPolicy',{buyerId:'buyer_a',currencyCode:'eur',mode:"monthly",limit}))
 assert.throws(()=>request('../company','policies'))
 assert.throws(()=>request('company_a','anything'))
})
test('approval email landing returns only to a currently authorized Company',()=>{
 const destination=navigation.approvalLandingDestination
 assert.equal(destination('?company_id=company_a&approval_id=approval_a',['company_a']),'/business/company_a/approvals?approval_id=approval_a')
 assert.equal(destination('?company_id=company_a&approval_id=approval_a',['company_b']),null)
 assert.equal(destination('?company_id=company_a&approval_id=../private',['company_a']),null)
 assert.equal(destination('?company_id=company_a&company_id=company_b&approval_id=approval_a',['company_a','company_b']),null)
 assert.equal(destination('?company_id=company_a&approval_id=approval_a&next=https://evil.test',['company_a']),'/business/company_a/approvals?approval_id=approval_a')
 assert.equal(navigation.invitationLoginDestination('/business-approvals','?company_id=company_a'),'/business-approvals')
})
test("purchase authority has four explicit modes and never forwards buyer-supplied spend",()=>{
 for(const mode of ["always","unlimited","per_order","monthly"]){
  const limit=mode==="monthly"||mode==="per_order"?"300.50":"0"
  assert.deepEqual(request("co","setPolicy",{buyerId:"member",currencyCode:"eur",mode,limit,committed:"100"}).body,{buyer_id:"member",currency_code:"eur",mode,limit})
 }
 for(const mode of ["period",undefined,null,"",123])assert.throws(()=>request("co","setPolicy",{buyerId:"member",currencyCode:"eur",mode,limit:"300"}))
})
test("rejection notes are optional, bounded and only sent on rejection",()=>{
 const decide=(status:string,rejection_reason?:unknown)=>request('company_a','decide',{approvalId:'approval_1',status,rejection_reason}).body
 assert.deepEqual(decide('rejected','  Remove the three items.  '),{status:'rejected',rejection_reason:'Remove the three items.'})
 assert.deepEqual(decide('rejected','  '),{status:'rejected'})
 assert.deepEqual(decide('rejected'),{status:'rejected'})
 assert.deepEqual(decide('approved','Old note'),{status:'approved'})
 assert.deepEqual(decide('invalidated','Old note'),{status:'invalidated'})
 assert.equal(String(decide('rejected','a'.repeat(1000))?.rejection_reason).length,1000)
 assert.throws(()=>decide('rejected','a'.repeat(1001)))
 assert.throws(()=>decide('rejected',{}))
})

test("decisions do not assign checkout",()=>{
 const data={approvalId:"app_1",status:"approved",checkout_customer_id:"cus_1"}
 assert.throws(()=>approvalRequest("company_a","decide",data))
 assert.deepEqual(approvalRequest("company_a","decide",{approvalId:"app_1",status:"approved"}).body,{status:"approved"})
 assert.throws(()=>approvalRequest("company_a","decide",{...data,status:"rejected"}))
 assert.throws(()=>approvalRequest("company_a","decide",{...data,checkout_customer_id:" "}))
})
