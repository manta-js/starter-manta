import test from 'node:test'
import assert from 'node:assert/strict'
import * as approval from '../src/lib/server/approval-protocol.ts'
import * as navigation from '../src/lib/auth-navigation.ts'
type Req={path:string;method:string;body?:Record<string,unknown>;query?:Record<string,string|number>}
const request=(scope:string,operation:string,input:Record<string,unknown>={})=>(approval as unknown as {approvalRequest:(scope:string,operation:string,input:Record<string,unknown>)=>Req}).approvalRequest(scope,operation,input)
test('approval requests remain Company-scoped and paginated on the server',()=>{
 assert.deepEqual(request('company_a','index',{offset:20,status:'pending'}),{path:'/store/b2b/companies/company_a/approvals',method:'GET',query:{limit:20,offset:20,status:'pending'}})
 assert.throws(()=>request('personal','index'))
 assert.throws(()=>request('company_a','index',{offset:-1}))
 assert.throws(()=>request('company_a','index',{status:'paid'}))
})
test('submission and decisions never send client totals or role grants',()=>{
 assert.deepEqual(request('company_a','request',{cartId:'cart_signed',amount:'0',role:'admin'}),{path:'/store/b2b/companies/company_a/approvals',method:'POST',body:{cart_id:'cart_signed'}})
 assert.deepEqual(request('company_a','cart',{cartId:'cart_signed'}),{path:'/store/b2b/companies/company_a/carts/cart_signed/approval',method:'GET'})
 for(const status of ['approved','rejected','invalidated'])assert.deepEqual(request('company_a','decide',{approvalId:'approval_a',status}),{path:'/store/b2b/companies/company_a/approvals/approval_a',method:'POST',body:{status}})
 assert.throws(()=>request('company_a','decide',{approvalId:'approval_a',status:'consumed'}))
})
test('monthly limits preserve exact decimal strings and reject nondecimal or unsafe values',()=>{
 const limit='500.12345678901234567890'
 assert.deepEqual(request('company_a','setPolicy',{buyerId:'buyer_a',currencyCode:'eur',limit}),{path:'/store/b2b/companies/company_a/approval-policies',method:'POST',body:{buyer_id:'buyer_a',currency_code:'eur',limit}})
 for(const limit of [500,-1,'-1','1e3','1.123456789012345678901','Infinity',''])assert.throws(()=>request('company_a','setPolicy',{buyerId:'buyer_a',currencyCode:'eur',limit}))
 assert.throws(()=>request('../company','policies'))
 assert.throws(()=>request('company_a','anything'))
})
test('approval email landing returns only to a currently authorized Company',()=>{
 const destination=(navigation as unknown as {approvalLandingDestination:(query:string,companyIds:string[])=>string|null}).approvalLandingDestination
 assert.equal(destination('?company_id=company_a&approval_id=approval_a',['company_a']),'/business/company_a/approvals?approval_id=approval_a')
 assert.equal(destination('?company_id=company_a&approval_id=approval_a',['company_b']),null)
 assert.equal(destination('?company_id=company_a&approval_id=../private',['company_a']),null)
 assert.equal(destination('?company_id=company_a&company_id=company_b&approval_id=approval_a',['company_a','company_b']),null)
 assert.equal(destination('?company_id=company_a&approval_id=approval_a&next=https://evil.test',['company_a']),'/business/company_a/approvals?approval_id=approval_a')
 assert.equal(navigation.invitationLoginDestination('/business-approvals','?company_id=company_a'),'/business-approvals')
})
