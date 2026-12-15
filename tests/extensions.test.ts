import { test } from "node:test"
import assert from "node:assert/strict"
import {
  paymentMethods,
  extensionRequest,
  proofUpload,
} from "../src/lib/server/extension-protocol.ts"
import { checkoutFingerprint } from "../src/lib/server/checkout-review.ts"
test("methods come from actual provider list; guests never receive bank and no fallback is invented", () => {
  assert.deepEqual(paymentMethods({ payment_providers: [] }, true), [])
  assert.deepEqual(
    paymentMethods(
      {
        payment_providers: [
          { id: "pp_bank-transfer_bank" },
          { id: "pp_system_default" },
          { id: "pp_stripe_stripe" },
        ],
      },
      false
    ).map((p) => p.id),
    ["pp_system_default"]
  )
  assert.equal(
    paymentMethods({ payment_providers: [{ id: "pp_bank-transfer_bank" }] }, true)[0].kind,
    "bank"
  )
})
test("explicit extension protocol rejects upstream URLs and scopes Company credit", () => {
  assert.equal(
    extensionRequest("company_a", "creditCart", { cartId: "cart_a" }).path,
    "/store/b2b/companies/company_a/carts/cart_a/credit"
  )
  assert.throws(() => extensionRequest("personal", "applyCredit", { cartId: "cart_a" }))
  assert.throws(() => extensionRequest("company_a", "bankOrder", { orderId: "../foreign" }))
})
test("payment and company credit changes invalidate approval even when totals stay equal", () => {
  const cart = {
    id: "cart",
    total: 100,
    payment_collection: {
      payment_sessions: [{ id: "session", provider_id: "pp_system_default", amount: 100 }],
    },
    credit_lines: [],
  }
  assert.notEqual(
    checkoutFingerprint(cart),
    checkoutFingerprint({
      ...cart,
      payment_collection: {
        payment_sessions: [{ id: "session", provider_id: "pp_bank-transfer_bank", amount: 100 }],
      },
    })
  )
  assert.notEqual(
    checkoutFingerprint(cart),
    checkoutFingerprint({
      ...cart,
      credit_lines: [
        { id: "credit", amount: 20, reference: "company_credit", reference_id: "account_a" },
      ],
    })
  )
})
test("proof validation refuses oversized and malformed input before any backend call", () => {
  assert.throws(() => proofUpload({ filename: "../bad.pdf", content_base64: "JVBERi0=" }))
  assert.throws(() =>
    proofUpload({ filename: "proof.pdf", content_base64: "x".repeat(7 * 1024 * 1024) })
  )
  assert.equal(
    proofUpload({
      filename: "proof.pdf",
      content_base64: Buffer.from("%PDF-1.4").toString("base64"),
    }).filename,
    "proof.pdf"
  )
})

test("current payment cancellation invalidates review and disabled add-on capabilities retain history", async () => {
  const cart = {
    id: "cart",
    total: 100,
    payment_collection: {
      payment_sessions: [
        { id: "session", provider_id: "pp_bank-transfer_bank", status: "pending", amount: 100 },
      ],
    },
  }
  assert.notEqual(
    checkoutFingerprint(cart),
    checkoutFingerprint({
      ...cart,
      payment_collection: {
        payment_sessions: [
          { id: "session", provider_id: "pp_bank-transfer_bank", status: "canceled", amount: 100 },
        ],
      },
    })
  )
  const { readCapabilities } = await import("../src/lib/server/commercial.ts")
  const feature = { installed: true, read: true, canInitiate: false, enabled: false }
  const response = {
    version: 1,
    core: true,
    mode: "mixed",
    quotation: feature,
    salesProposals: feature,
    companyCredit: feature,
  }
  assert.equal(readCapabilities(response).companyCredit?.read, true)
  assert.throws(() => readCapabilities({ ...response, companyCredit: { ...feature, read: "yes" } }))
  assert.throws(() => readCapabilities({ ...response, companyCredit: null }))
})
test("Company grouped additions and strict Bank guard use only documented paths", async () => {
  const { companyRequest, commercePathAllowed } =
    await import("../src/lib/server/company-protocol.ts")
  assert.deepEqual(
    companyRequest("company_a", "addLines", {
      cartId: "cart_a",
      items: [
        { variant_id: "variant_a", quantity: 3 },
        { variant_id: "variant_b", quantity: 3 },
      ],
    }),
    {
      path: "/store/b2b/companies/company_a/carts/cart_a/line-items",
      method: "POST",
      body: {
        items: [
          { variant_id: "variant_a", quantity: 3 },
          { variant_id: "variant_b", quantity: 3 },
        ],
      },
    }
  )
  assert.equal(
    commercePathAllowed("/store/bank-transfers/orders/order_a/proof/proof_a/download", "b2b_only"),
    true
  )
  assert.equal(
    commercePathAllowed("/store/bank-transfers/orders/order_a/payment-session", "b2b_only"),
    false
  )
  assert.equal(
    commercePathAllowed("/store/bank-transfers/orders/order_a/proof/proof_a/delete", "b2b_only"),
    false
  )
  assert.equal(commercePathAllowed("/store/payment-providers?region_id=region_a", "b2b_only"), true)
  assert.throws(() =>
    extensionRequest("company_a", "creditHistory", { accountId: "account_a", offset: -1 })
  )
})

test('zero-due credit checkout does not require or fabricate a payment method',async()=>{
 const {paymentChoice}=await import('../src/lib/server/extension-protocol.ts')
 assert.equal(paymentChoice('pp_bank-transfer_bank',0,[]),null)
 assert.throws(()=>paymentChoice('pp_bank-transfer_bank',80,[]))
 assert.equal(paymentChoice('pp_bank-transfer_bank',80,[{id:'pp_bank-transfer_bank',label:'Bank transfer',kind:'bank'}])?.kind,'bank')
})
test('variant lots keep sibling variants independent and evaluate the final quantity',async()=>{
 const {variantQuantityState}=await import('../src/lib/commerce.ts')
 const lines=[{productId:'product_a',variantId:'variant_a',size:'A',quantity:2},{productId:'product_a',variantId:'variant_b',size:'B',quantity:3}]
 assert.deepEqual(variantQuantityState('variant_a',6,lines,4),{multiple:6,already:2,initialQuantity:6,canAdd:false})
 assert.equal(variantQuantityState('variant_a',6,lines,1).canAdd,false)
 assert.equal(variantQuantityState('variant_b',6,lines,3).canAdd,false)
 assert.equal(variantQuantityState('variant_c',2,lines,2).already,0)
 assert.equal(variantQuantityState('variant_a',32,[],64).canAdd,true)
 assert.equal(variantQuantityState('variant_a',32,[],33).canAdd,false)
 assert.equal(variantQuantityState('variant_a',undefined,[],1).canAdd,true)
 assert.throws(()=>variantQuantityState('variant_a',0,[],1))
})
test('variant lot batch requests preserve Company scope and accept only bounded native IDs',()=>{
 assert.deepEqual(extensionRequest('company_a','productRules',{variantIds:['variant_a','variant_b']}),{path:'/store/b2b/companies/company_a/purchase-rules',method:'GET',query:{variant_ids:['variant_a','variant_b']}})
 assert.throws(()=>extensionRequest('personal','productRules',{variantIds:['variant_a']}))
 for(const ids of [[],['variant_a','variant_a'],['../another'],Array.from({length:101},(_,i)=>'variant_'+i)]) assert.throws(()=>extensionRequest('company_a','productRules',{variantIds:ids}))
})

test('generic Core discovery enables Lists and Approvals and rejects malformed capability flags',async()=>{
 const {readCapabilities}=await import('../src/lib/server/commercial.ts')
 const feature={installed:true,read:true,canInitiate:true,enabled:true}
 const response={version:1,core:true,mode:'mixed',quotation:{installed:false,read:false,canInitiate:false},salesProposals:{installed:false,read:false,canInitiate:false},extensions:{lists:feature,approvals:feature,'purchase-rules':feature}}
 const result=readCapabilities(response)
 assert.deepEqual(result.lists,feature);assert.deepEqual(result.approvals,feature);assert.deepEqual(result.purchaseRules,feature)
 assert.throws(()=>readCapabilities({...response,extensions:{lists:{...feature,enabled:'yes'}}}))
 assert.throws(()=>readCapabilities({...response,extensions:[]}))
})

test("Company Bank uses the checked Core payment path while personal Bank remains native",()=>{
 assert.deepEqual(extensionRequest("company_a","bankSession",{cartId:"cart_a",providerId:"pp_bank-transfer_bank"}),{path:"/store/b2b/companies/company_a/carts/cart_a/payment-sessions",method:"POST",body:{provider_id:"pp_bank-transfer_bank"}})
 assert.deepEqual(extensionRequest("personal","bankSession",{cartId:"cart_a",providerId:"pp_bank-transfer_bank"}),{path:"/store/bank-transfers/carts/cart_a/payment-session",method:"POST",body:{provider_id:"pp_bank-transfer_bank"}})
})
