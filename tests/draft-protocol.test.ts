import test from 'node:test';
import assert from 'node:assert/strict';
import {companyRequest} from '../src/lib/server/company-protocol.ts';
import {approvalRequest} from '../src/lib/server/approval-protocol.ts';
test('commercial acceptance and native Draft placement use distinct Company actions',()=>{
 const input={negotiationId:'prop_a',revision:4,role:'admin',amount:'0',cartId:'fake_cart'};
 assert.deepEqual(companyRequest('company_a','acceptNegotiation',input),{path:'/store/b2b/companies/company_a/quotes/prop_a/accept',method:'POST',body:{revision:4}});
 assert.deepEqual(companyRequest('company_a','placeNegotiation',input),{path:'/store/b2b/companies/company_a/quotes/prop_a/confirm',method:'POST',body:{revision:4}});
});
test('Draft approval uses a real Draft reference and a revision precondition, never a Cart alias',()=>{
 const input={draftOrderId:'order_draft',revision:4,cartId:'fake_cart',amount:'0',role:'admin'};
 assert.deepEqual(approvalRequest('company_a','draft',input),{path:'/store/b2b/companies/company_a/draft-orders/order_draft/approval',method:'GET'});
 assert.deepEqual(approvalRequest('company_a','requestDraft',input),{path:'/store/b2b/companies/company_a/approvals',method:'POST',body:{resource_reference:{type:'draft_order',id:'order_draft'},expected_revision:4}});
});
test('Draft resource operations reject invalid scope, identity and revision',()=>{
 assert.throws(()=>approvalRequest('personal','draft',{draftOrderId:'order_draft'}));
 assert.throws(()=>approvalRequest('company_a','draft',{draftOrderId:'../orders/private'}));
 for(const revision of [-1,1.2,'4',undefined])assert.throws(()=>approvalRequest('company_a','requestDraft',{draftOrderId:'order_draft',revision}));
});
