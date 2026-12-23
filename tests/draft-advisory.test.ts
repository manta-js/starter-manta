import test from 'node:test';import assert from 'node:assert/strict';import * as protocol from '../src/lib/server/approval-protocol.ts';
const expected={draftOrderId:'order_draft',revision:4,propositionId:'prop_a',acceptanceId:'acceptance_a'};
const status={mode:'always',cart_id:null,role:'member',buyer_id:'buyer_a',can_place:false,approval_required:true,currency_code:'eur',amount:'500.12345678901234567890',period:'2026-12-01T00:00:00Z',limit:'0',committed:'0',reserved:'0',remaining:'0',request:null,resource_reference:{type:'draft_order',id:'order_draft'},resource_revision:4,proposition_id:'prop_a',acceptance_id:'acceptance_a'};
test('Draft advisory binds the exact accepted purchase while preserving money strings',()=>{const result=protocol.readDraftApproval(status,expected);assert.equal(result.amount,status.amount);assert.deepEqual(result.resource_reference,status.resource_reference);});
test('advisory never turns a Cart, foreign Draft or historical acceptance into authority',()=>{for(const changed of [{cart_id:'fake_cart'},{resource_reference:{type:'cart',id:'order_draft'}},{resource_reference:{type:'draft_order',id:'another_draft'}},{resource_revision:5},{proposition_id:'prop_other'},{acceptance_id:'acceptance_other'},{can_place:'yes'}])assert.throws(()=>protocol.readDraftApproval({...status,...changed},expected));});
test('Draft request uses positive reviewed revision only',()=>{assert.throws(()=>protocol.approvalRequest('company_a','requestDraft',{draftOrderId:'order_draft',revision:0}));});
test('Alice can spend freely by default but cannot place a second 300 EUR purchase above 500 EUR this month',()=>{
 const candidate={...status,amount:"300",committed:"300",mode:"unlimited",limit:null,remaining:null,can_place:true,approval_required:false}
 assert.equal(protocol.readDraftApproval(candidate,expected).can_place,true)
 const blocked={...candidate,mode:"monthly",limit:"500",remaining:"200",can_place:false,approval_required:true}
 for(const result of [protocol.readDraftApproval(blocked,expected),protocol.readCartApproval({...blocked,cart_id:"cart_a"})]){
  assert.equal(result.can_place,false)
  assert.equal(result.remaining,"200")
  assert.equal(result.approval_required,true)
 }
 assert.throws(()=>protocol.readCartApproval({...blocked,mode:"unknown"}))
})
