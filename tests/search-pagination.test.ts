import test from "node:test"
import assert from "node:assert/strict"
import { collectSearchPages } from "../src/lib/search-pagination.ts"
import { nextSearchOffset } from "../src/lib/server/product-search.ts"
test("search continues after an authorised hydration page contains no products",async()=>{
  const offsets:number[]=[]
  const found=await collectSearchPages(async offset=>{offsets.push(offset);return offset===0?{products:[],nextOffset:100}:{products:[{id:"allowed"}],nextOffset:null}},new AbortController().signal)
  assert.deepEqual(found,[{id:"allowed"}]);assert.deepEqual(offsets,[0,100])
})
test("duplicate raw index IDs do not end a full native or Company search page",()=>{
  const ids=Array.from({length:100},()=>"product_a")
  assert.equal(nextSearchOffset({ids,count:200},0,100,true),100)
  assert.equal(nextSearchOffset({results:[{hits:ids.map(id=>({id})),metadata:{count:200}}]},0,100,false),100)
})
