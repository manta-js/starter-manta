import test from "node:test"
import assert from "node:assert/strict"
import { purchaseCheckoutAllowed, type PurchaseView } from "../src/lib/extensions.ts"
const minimum = { enabled: true, allowed: true, minimum_amount: "100", merchandise_amount: "120", missing_amount: "0", currency_code: "eur" }
test("checkout remains available when Purchase Rules is absent or effective rules allow it",()=>{
  assert.equal(purchaseCheckoutAllowed(),true)
  assert.equal(purchaseCheckoutAllowed({minimum,quantities:[]}),true)
  assert.equal(purchaseCheckoutAllowed({minimum:{...minimum,enabled:false,allowed:true},quantities:[{product_id:"prod_x",quantity:1,minimum_quantity:1,allowed:true}]}),true)
})
test("checkout refuses merchandise below minimum despite an otherwise reviewed order",()=>{
  const purchase:PurchaseView={minimum:{...minimum,allowed:false,merchandise_amount:"90",missing_amount:"10"},quantities:[]}
  assert.equal(purchaseCheckoutAllowed(purchase),false)
})
test("checkout refuses an insufficient product quantity even when the amount minimum is met",()=>{
  assert.equal(purchaseCheckoutAllowed({minimum,quantities:[{product_id:"prod_x",quantity:5,minimum_quantity:6,allowed:false}]}),false)
})
