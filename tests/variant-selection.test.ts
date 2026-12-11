import test from "node:test"
import assert from "node:assert/strict"
import { selectedProductVariant } from "../src/lib/product.ts"
import { mapProduct } from "../src/lib/server/mapping.ts"

const product=mapProduct({id:"product",variants:[
  {id:"first",title:"20 mm",calculated_price:{calculated_amount:1}},
  {id:"second",title:"40 mm",calculated_price:{calculated_amount:2}},
]})

test("an explicit variant ID wins over a conflicting legacy label",()=>{
  assert.equal(selectedProductVariant(product,{variantId:"second",size:"20 mm"})?.id,"second")
})
test("an invalid explicit variant ID never falls back to another purchasable variant",()=>{
  for(const variantId of ["foreign", "", null, 123])assert.equal(selectedProductVariant(product,{variantId,size:"20 mm"}),undefined)
})
test("legacy size selection requires one exact unambiguous full label",()=>{
  assert.equal(selectedProductVariant(product,{size:"40 mm"})?.id,"second")
  assert.equal(selectedProductVariant(product,{size:"unknown"}),undefined)
  const ambiguous={...product,variants:product.variants!.map(v=>({...v,size:"same"}))}
  assert.equal(selectedProductVariant(ambiguous,{size:"same"}),undefined)
})
