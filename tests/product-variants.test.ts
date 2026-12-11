import test from "node:test"
import assert from "node:assert/strict"
import { mapProduct, mapCart } from "../src/lib/server/mapping.ts"

const nativeProduct = () => ({
  id: "prod_fastener", title: "Socket screw", description: "Fastener for a specified assembly.",
  options: [{id:"opt_thread",title:"Thread"},{id:"opt_length",title:"Length"}],
  metadata: { material:"Stainless steel", packaging:"Box of 50", specifications:[{label:"Standard",value:"ISO 4762"}] },
  variants: [
    {id:"var_short",sku:"SC-M8-20",title:"M8 / 20 mm",options:[{id:"value_8",option_id:"opt_thread",value:"M8"},{id:"value_20",option_id:"opt_length",value:"20 mm"}],calculated_price:{calculated_amount:8.25}},
    {id:"var_long",sku:"SC-M8-40",title:"M8 / 40 mm",options:[{id:"value_8",option_id:"opt_thread",value:"M8"},{id:"value_40",option_id:"opt_length",value:"40 mm"}],calculated_price:{calculated_amount:11.5}},
  ],
})

test("product variants retain IDs, SKU and every named option, with distinct full display labels", () => {
  const product=mapProduct(nativeProduct())
  const [short,long]=product.variants!
  assert.equal(short.id,"var_short")
  assert.equal(short.sku,"SC-M8-20")
  assert.deepEqual(short.options,[{id:"value_8",optionId:"opt_thread",title:"Thread",value:"M8"},{id:"value_20",optionId:"opt_length",title:"Length",value:"20 mm"}])
  assert.equal(short.size,"Thread: M8 · Length: 20 mm")
  assert.equal(long.size,"Thread: M8 · Length: 40 mm")
})

test("product detail content comes from actual native description and metadata", () => {
  const product=mapProduct(nativeProduct())
  assert.equal(product.description,"Fastener for a specified assembly.")
  assert.equal(product.material,"Stainless steel")
  assert.equal(product.packaging,"Box of 50")
  assert.deepEqual(product.specifications,[{label:"Standard",value:"ISO 4762"}])
  const unknown=mapProduct({id:"plain",title:"No supplied details",variants:[{id:"v",calculated_price:{calculated_amount:1}}]})
  assert.equal(unknown.description,"")
  assert.equal(unknown.material,"")
  assert.deepEqual(unknown.specifications,[])
})

test("legacy single option labels remain usable and duplicate option labels stay unique", () => {
  const single=mapProduct({id:"tee",options:[{id:"size",title:"Size"}],variants:[{id:"m",sku:"M",options:[{id:"value_m",option_id:"size",value:"M"}],calculated_price:{calculated_amount:10}}]})
  assert.equal(single.variants![0].size,"M")
  const raw=nativeProduct();raw.variants[1].options=raw.variants[0].options
  const duplicate=mapProduct(raw)
  assert.notEqual(duplicate.variants![0].size,duplicate.variants![1].size)
})

test("cart and order labels resolve through the exact native variant ID", () => {
  const product=mapProduct(nativeProduct())
  const cart=mapCart({id:"cart",subtotal:11.5,tax_total:0,shipping_total:0,total:11.5,items:[{id:"line",product_id:product.id,variant_id:"var_long",variant_title:"M8",quantity:1,unit_price:11.5,total:11.5}]},[product])
  assert.equal(cart.lines[0].variantId,"var_long")
  assert.equal(cart.lines[0].size,"Thread: M8 · Length: 40 mm")
})
