import test from "node:test"
import assert from "node:assert/strict"
import { mapNegotiation } from "../src/lib/server/mapping.ts"
import { bankProofUploadAllowed, bankReviewLabel } from "../src/lib/extensions.ts"

test("negotiation preserves the observed revision and supplied public conversation", () => {
 const messages=[{id:"m1",text:"First request",author_type:"customer",created_at:"2026-12-12"},{id:"m2",text:"Revised terms",author_type:"merchant"}]
 const history=[{action:"published",revision:2},{action:"changes_requested",revision:3}]
 const record=mapNegotiation({id:"q",revision:3,status:"changes_requested",messages,history,draft_order:{items:[],total:10}},"company_a")
 assert.equal(record.revision,3)
 assert.equal(record.negotiationStatus,"changes_requested")
 assert.deepEqual(record.messages,messages)
 assert.deepEqual(record.history,history)
 assert.ok(record.conversationActions?.includes("sendNegotiationMessage"))
 assert.ok(!record.conversationActions?.includes("reviseNegotiation"))
 const republished=mapNegotiation({id:"q",revision:4,status:"published",draft_order:{items:[],total:10}},"company_a")
 assert.ok(republished.conversationActions?.includes("reviseNegotiation"))
 assert.ok(republished.conversationActions?.includes("cancelNegotiation"))
 const closed=mapNegotiation({id:"q",revision:5,status:"cancelled",draft_order:{items:[],total:10}},"company_a")
 assert.deepEqual(closed.conversationActions,[])
 const confirmed=mapNegotiation({id:"q",revision:5,status:"confirmed",order_id:"order",draft_order:{items:[],total:10}},"company_a")
 assert.deepEqual(confirmed.conversationActions,["sendNegotiationMessage"])
 assert.ok(!confirmed.allowedActions?.includes("accept"))
})
test("Bank proof review is independent of acceptance, funds and preparation", () => {
 assert.equal(bankReviewLabel("pending"),"Submitted — awaiting review")
 assert.equal(bankReviewLabel("approved"),"Accepted")
 assert.equal(bankReviewLabel("rejected"),"Rejected")
 assert.equal(bankReviewLabel(undefined),"Awaiting submission")
 const view={bank_transfer:{status:"pending",committed:true,proof:{id:"proof"}},order:{status:"pending"}}
 assert.equal(bankProofUploadAllowed(view,true),false)
 assert.equal(bankProofUploadAllowed({...view,bank_transfer:{...view.bank_transfer,status:"rejected"}},true),true)
 assert.equal(bankProofUploadAllowed({...view,order:{status:"canceled"}},true),false)
 assert.equal(bankProofUploadAllowed({cart:{completed_at:"2026-12-12"}},true),false)
 assert.equal(bankProofUploadAllowed({},false),false)
 assert.equal(bankProofUploadAllowed({},true),true)
})

test("conversation writes are scoped to a company and require the observed revision", async () => {
 const {companyRequest}=await import("../src/lib/server/company-protocol.ts")
 for (const [operation,path,body] of [
  ["reviseNegotiation","request-change",{revision:4,message:"Another revision"}],
  ["sendNegotiationMessage","messages",{revision:4,text:"Another revision"}],
  ["cancelNegotiation","cancel",{revision:4,message:"Another revision"}],
 ] as const) {
  const request=companyRequest("company_a",operation,{negotiationId:"q",revision:4,message:"Another revision"})
  assert.equal(request.path,`/store/b2b/companies/company_a/quotes/q/${path}`)
  assert.deepEqual(request.body,body)
  assert.throws(()=>companyRequest("company_a",operation,{negotiationId:"q",message:"Missing revision"}))
  assert.throws(()=>companyRequest("company_a",operation,{negotiationId:"../foreign",revision:4,message:"Invalid ID"}))
 }
})

test("message history uses the backend count and pagination contract", async () => {
 const {companyRequest}=await import("../src/lib/server/company-protocol.ts")
 assert.deepEqual(companyRequest("company_a","negotiationMessages",{negotiationId:"q",offset:100,limit:10}), {
  path:"/store/b2b/companies/company_a/quotes/q/messages",method:"GET",query:{offset:100,limit:10}
 })
})
