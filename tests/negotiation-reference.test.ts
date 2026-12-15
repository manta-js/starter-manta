import assert from "node:assert/strict"
import {test} from "node:test"
import {mapNegotiation} from "../src/lib/server/mapping.ts"

const record={id:"bprop_private",origin:"customer",status:"requested",revision:1,draft_order:{id:"order_private",display_id:41,total:10,items:[]}}
test("the authorized native Draft counter is the commercial display reference, not its API identity",()=>{
 const mapped=mapNegotiation(record,"company_a")
 assert.equal(mapped.displayId,"41")
 assert.equal(mapped.id,"bprop_private")
 assert.equal(mapped.draftOrderId,"order_private")
 assert.equal(mapped.title,"Quote request")
 assert.equal(mapNegotiation({...record,display_id:"52"},"company_a").displayId,"52")
})
test("missing or malformed counters never turn an opaque identifier into a display reference",()=>{
 for(const value of [undefined,null,0,-1,1.5,"bprop_private","",{}]){
  const mapped=mapNegotiation({...record,draft_order:{...record.draft_order,display_id:value}},"company_a")
  assert.equal(mapped.displayId,undefined)
  assert.equal(mapped.title,"Quote request")
  assert.equal(mapped.id,"bprop_private")
 }
})
