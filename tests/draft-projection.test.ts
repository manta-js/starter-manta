import test from 'node:test';import assert from 'node:assert/strict';import {mapNegotiation} from '../src/lib/server/mapping.ts';
const offer={id:'prop_a',company_id:'company_a',draft_order_id:'order_draft',revision:4,status:'published',draft_order:{id:'order_draft',items:[],total:250},commercial_acceptance:{id:'acceptance_a',proposition_id:'prop_a',company_id:'company_a',draft_order_id:'order_draft',revision:4,accepted_at:'2026-12-13T04:00:00Z'},allowed_actions:{accept:false,place:false,request_approval:true,resume_placement:false}};
test('commercial acceptance is visible without inventing a placed order',()=>{const record=mapNegotiation(offer,'company_a');assert.equal(record.status,'Accepted');assert.equal(record.orderId,undefined);assert.equal(record.acceptance?.id,'acceptance_a');assert.equal(record.draftOrderId,'order_draft');assert.deepEqual(record.placementActions,['request_approval']);});
test('server permits commercial acceptance independently of payment choices',()=>{const record=mapNegotiation({...offer,commercial_acceptance:null,allowed_actions:{accept:true,place:false,request_approval:false,resume_placement:false},payment_options:[{id:'bank'}]},'company_a');assert.ok(record.allowedActions?.includes('accept'));assert.deepEqual(record.placementActions,[]);});
test('historical acceptance does not accept a later revision or override expiry',()=>{const newer=mapNegotiation({...offer,revision:5,allowed_actions:{accept:true,place:false,request_approval:false,resume_placement:false}},'company_a');assert.equal(newer.status,'Ready to accept');assert.equal(newer.acceptance,undefined);const expired=mapNegotiation({...offer,expired:true},'company_a');assert.equal(expired.status,'Expired');assert.deepEqual(expired.placementActions,[]);});

test('confirmed orders expose the accepted total independently of the original offer',()=>{
 const confirmed={...offer,status:"confirmed",order_id:"order_draft",commercial_acceptance:{...offer.commercial_acceptance,snapshot:{total:275}}}
 assert.equal(mapNegotiation(confirmed,"company_a").acceptedTotal,275)
 assert.equal(mapNegotiation(confirmed,"company_a").total,250)
 assert.equal(mapNegotiation({...confirmed,revision:6},"company_a").acceptedTotal,undefined)
})

test('an accepted offer cannot be revised or cancelled using the conversation',()=>{
 const record=mapNegotiation(offer,"company_a")
 assert.equal(record.conversationActions?.includes("reviseNegotiation"),false)
 assert.equal(record.conversationActions?.includes("cancelNegotiation"),false)
})
