import assert from "node:assert/strict"
import {test} from "node:test"
import {mapNegotiation} from "../src/lib/server/mapping.ts"

const base={id:"p",origin:"customer",status:"published",revision:4,draft_order:{id:"o",total:34,items:[]}}
test("proposal history keeps only buyer-visible versions and frozen prices",()=>{
  const record=mapNegotiation({...base,history:[
    {action:"transferred",revision:1,snapshot:{items:[{quantity:2,variant_id:"v"}]}},
    {action:"editing",revision:2},
    {action:"published",revision:2,snapshot:{total:36,currency_code:"eur",items:[{title:"Shirt",variant_title:"S",quantity:2,unit_price:18,total:36}]}},
    {action:"published",revision:4},
  ]},"c")
  assert.deepEqual(record.history?.map(h=>h.action),["transferred","published","published"])
  assert.equal(record.history?.[0].snapshot?.lines[0].quantity,2)
  assert.equal(record.history?.[0].snapshot?.lines[0].unitPrice,undefined)
  assert.equal(record.history?.[0].snapshot?.total,undefined)
  assert.equal(record.history?.[1].snapshot?.lines[0].unitPrice,18)
  assert.equal(record.history?.[1].snapshot?.total,36)
})
test("merchant proposal starts on the day the buyer received it",()=>{
  const record=mapNegotiation({...base,origin:"merchant",created_at:"2026-03-01",history:[
    {action:"created",created_at:"2026-03-01"},
    {action:"published",revision:4,created_at:"2026-03-03"},
  ]},"c")
  assert.equal(record.date,"2026-03-03")
  assert.deepEqual(record.history?.map(h=>h.action),["published"])
})
