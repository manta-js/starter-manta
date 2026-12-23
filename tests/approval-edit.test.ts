import test from 'node:test';import assert from 'node:assert/strict';import * as approval from '../src/lib/approvals.ts';
test('pending and approved requests lock purchase edits',()=>{for(const status of ['pending','approved'])assert.equal(approval.purchaseIsLocked({request:{status}}),true);});
test('rejected or explicitly invalidated approval permits a new purchase review',()=>{for(const status of ['rejected','invalidated'])assert.equal(approval.purchaseIsLocked({request:{status}}),false);assert.equal(approval.purchaseIsLocked({request:null}),false);});
test('an unresolved native payment remains locked even after a terminal request status',()=>{for(const status of ['pending','approved','rejected','invalidated'])assert.equal(approval.purchaseIsLocked({paymentPrepared:true,request:{status}}),true);assert.equal(approval.purchaseIsLocked({paymentPrepared:true}),true);});

const request={id:"appr_1",cart_id:"cart_1",customer_id:"customer",buyer_id:"buyer",status:"rejected",can_edit:true} as approval.ApprovalRequest
test("only the requester can correct the latest eligible cart, without changing their shopping cart",()=>{
 const edit=(changes:Partial<approval.ApprovalRequest>)=>approval.purchaseActions({...request,...changes},"buyer","customer").edit
 assert.equal(edit({}),true)
 for(const changes of [{can_edit:false},{can_edit:undefined},{reservation_id:"hold"},{cart_id:null},{customer_id:"other"},{consumed_order_id:"order"}])assert.equal(edit(changes),false)
 assert.equal(approval.purchaseActions(request,"admin","other",true).edit,false)
 assert.equal(approval.purchaseCheckoutPath(request),"/checkout?purchase=appr_1")
 assert.equal(approval.purchaseCheckoutPath({...request,cart_id:null,proposition_id:"prop_1"}),"/sales-proposals/prop_1/checkout")
})
test("approval is distinct from placing the order",()=>{
 const pending={...request,status:"pending"} as const
 assert.equal(approval.purchaseActions(pending,"buyer","customer",true).decide,false)
 assert.equal(approval.purchaseActions(pending,"admin","other",true).decide,true)
 assert.equal(approval.purchaseActions(pending,"admin","other",true).checkout,false)
 const ready={...request,status:"approved"} as const
 assert.equal(approval.purchaseActions(ready,"admin","other",true).checkout,true)
 assert.equal(approval.purchaseActions(ready,"buyer","customer").checkout,true)
 assert.equal(approval.purchaseActions(ready,"third","third").checkout,false)
 assert.equal(approval.purchaseActions({...ready,consumed_order_id:"done"},"buyer","customer").checkout,false)
})

test("reviewed purchases can be resubmitted after rejection if the revised total still requires approval",()=>{
 const status={approval_required:true,request} as approval.CartApprovalStatus
 assert.equal(approval.canRequestApproval(status),true)
 assert.equal(approval.canRequestApproval({...status,request:null}),true)
 assert.equal(approval.canRequestApproval({...status,request:{...request,status:"invalidated"}}),true)
 assert.equal(approval.canRequestApproval({...status,request:{...request,status:"pending"}}),false)
 assert.equal(approval.canRequestApproval({...status,request:{...request,status:"approved"}}),false)
 assert.equal(approval.canRequestApproval({...status,approval_required:false}),false)
 assert.equal(approval.canRequestApproval({...status,blocked_reason:"another_requester"}),false)
 assert.equal(approval.canRequestApproval(status,true),false)
})
