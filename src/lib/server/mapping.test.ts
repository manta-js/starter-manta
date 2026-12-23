import test from "node:test"
import assert from "node:assert/strict"
import { mapProduct, mapCart, mapNegotiation } from "./mapping.ts"
test("catalog refuses missing contextual prices instead of inventing retail prices", () => {
  assert.throws(() => mapProduct({id:"prod_1",title:"Tee",variants:[{id:"var_1"}]}), /price/i)
})
test("cart retains backend line prices and totals", () => {
  const cart = mapCart({id:"cart_1",subtotal:32,tax_total:6.4,shipping_total:5,total:43.4,items:[{id:"item_1",product_id:"prod_1",variant_id:"var_1",variant_title:"L",quantity:2,unit_price:16,total:38.4}]})
  assert.equal(cart.lines[0].unitPrice,16)
  assert.equal(cart.total,43.4)
  assert.equal(cart.tax,6.4)
})
test("accepted commercial records reference the confirmed order and cannot be accepted again", () => {
  const offer = mapNegotiation({id:"prop_1",origin:"merchant",revision:2,status:"accepted",order_id:"order_1",draft_order:{total:42,items:[]}},"company_1")
  assert.equal(offer.orderId,"order_1")
  assert.equal(offer.status,"Accepted")
  assert.deepEqual(offer.allowedActions,[])
})
import { isSameOriginRequest } from "./request-origin.ts"
test("cross-site and forged authority mutations are refused", () => {
  assert.equal(isSameOriginRequest({origin:"https://evil.test",host:"shop.test",protocol:"https:"}),false)
  assert.equal(isSameOriginRequest({origin:"https://shop.test",host:"shop.test",protocol:"https:"}),true)
  assert.equal(isSameOriginRequest({origin:null,host:"shop.test",protocol:"https:"}),false)
  assert.equal(isSameOriginRequest({origin:"https://shop.test",host:"other.test",protocol:"http:",configuredOrigin:"https://shop.test"}),false)
})
test("metadata categories come from the actual Medusa product", () => {
  const product=mapProduct({id:"prod_1",title:"Tee",metadata:{category:"T shirts",collection:"The essentials"},variants:[{id:"var_1",title:"M",calculated_price:{calculated_amount:39}}]})
  assert.equal(product.category,"T shirts")
  assert.equal(product.collection,"The essentials")
})
test("terminal native refusal statuses remain declined after refresh", () => {
  for(const status of ["customer_rejected","merchant_rejected"]) {
    const record=mapNegotiation({id:"prop_1",origin:"merchant",revision:2,status,draft_order:{total:42,items:[]}},"company_1")
    assert.equal(record.status,"Declined")
    assert.deepEqual(record.allowedActions,[])
  }
})
import { mapOrder } from "./mapping.ts"
import { checkoutFingerprint } from "./checkout-review.ts"
test("native order payment and fulfillment status remain distinct", () => {
  assert.equal(mapOrder({id:"o",total:1,items:[],status:"pending",payment_status:"captured",fulfillment_status:"shipped"},"personal").fulfillmentStatus,"shipped")
})
test("unsupported payment offers never advertise acceptance", () => {
  assert.deepEqual(mapNegotiation({id:"p",status:"published",payment_options:[{id:"unsupported"}],draft_order:{total:42,items:[]}},"c").allowedActions,["decline"])
})
test("checkout approval changes with native quantity, price, address, shipping and taxes", () => {
  const cart={id:"cart",email:"a@b.test",items:[{id:"i",quantity:1,unit_price:2,total:2}],shipping_address:{city:"Paris"},shipping_methods:[{id:"s",amount:1}],total:3,tax_total:0}
  for(const changed of [{...cart,email:"b@b.test"},{...cart,items:[{id:"i",quantity:2,unit_price:2,total:4}]},{...cart,shipping_address:{city:"Lyon"}},{...cart,shipping_methods:[{id:"s",amount:2}]},{...cart,tax_total:1},{...cart,total:4}])assert.notEqual(checkoutFingerprint(cart),checkoutFingerprint(changed))
  assert.equal(checkoutFingerprint(cart),checkoutFingerprint({...cart}))
})

import { shippingAddressTarget } from "./mapping.ts"
test("saving company delivery never converts an existing billing address",()=>{
  const billing={id:"billing",kind:"billing"}, shipping={id:"shipping",kind:"shipping"}
  assert.equal(shippingAddressTarget([billing],undefined),undefined)
  assert.equal(shippingAddressTarget([billing,shipping],undefined),shipping)
  assert.equal(shippingAddressTarget([billing,shipping],"billing"),undefined)
  assert.equal(shippingAddressTarget([billing,shipping],"shipping"),shipping)
  assert.equal(shippingAddressTarget([billing,shipping],"foreign"),undefined)
})
import { invitationLoginDestination } from "../auth-navigation.ts"
test("invitation login returns to its fixed route without putting the token in history",()=>{
  assert.equal(invitationLoginDestination("/business-invitation","?token=abc&next=https://evil.test"),"/business-invitation")
  assert.equal(invitationLoginDestination("/login","?next=https://evil.test"),undefined)
  assert.equal(invitationLoginDestination("/business-invitation","?token=https://evil.test"),"/business-invitation")
})
import { completedGuestCartId } from "./guest-order-recovery.ts"
test("guest order recovery only accepts the signed completed cart",()=>{
  const completed={id:"cart_signed",completed_at:"2026-12-09T12:00:00Z"}
  assert.equal(completedGuestCartId("cart_signed",completed),"cart_signed")
  assert.equal(completedGuestCartId(undefined,completed),undefined)
  assert.equal(completedGuestCartId("cart_foreign",completed),undefined)
  assert.equal(completedGuestCartId("cart_signed",{id:"cart_signed",completed_at:null}),undefined)
  assert.equal(completedGuestCartId("../foreign",{id:"../foreign",completed_at:"date"}),undefined)
})

test("commercial lifecycle preserves withdrawal, expiry and cancellation after refresh",()=>{
  for(const [status,label] of [["withdrawn","Withdrawn"],["expired","Expired"],["cancelled","Cancelled"]]) {
    const record=mapNegotiation({id:"p",status,draft_order:{total:42,items:[]}},"c")
    assert.equal(record.status,label)
    assert.deepEqual(record.allowedActions,[])
  }
  assert.equal(mapNegotiation({id:"p",status:"published",expired:true,draft_order:{total:42,items:[]}},"c").status,"Expired")
})

test("merchant product thumbnails retain their full CDN URL and query",()=>{
  const thumbnail="https://cdn.example.test/new-collection/custom-photo.webp?v=2"
  const product=mapProduct({id:"custom",title:"Merchant product",thumbnail,variants:[{id:"v",calculated_price:{calculated_amount:39}}]})
  assert.equal(product.image,thumbnail)
})


test("same-size Manta colours retain both options, SKUs and distinct variant labels",()=>{
  const product=mapProduct({id:"tee",title:"Essential tee",options:[{id:"size",title:"Size"},{id:"colour",title:"Color"}],variants:[
    {id:"black_m",sku:"MANTA-M-BLACK",options:[{option_id:"size",value:"M"},{option_id:"colour",value:"Black"}],calculated_price:{calculated_amount:39}},
    {id:"white_m",sku:"MANTA-M-WHITE",options:[{option_id:"size",value:"M"},{option_id:"colour",value:"White"}],calculated_price:{calculated_amount:49}},
  ]})
  assert.deepEqual(product.variants!.map(v=>v.options.map(o=>o.value)),[["M","Black"],["M","White"]])
  assert.deepEqual(product.variants!.map(v=>v.sku),["MANTA-M-BLACK","MANTA-M-WHITE"])
  assert.notEqual(product.variants![0].size,product.variants![1].size)
})

test("checkout preserves the promotion amount separately from discounted tax",()=>{
 const cart=mapCart({id:"cart",subtotal:72,shipping_subtotal:10,item_subtotal:72,tax_total:0,discount_total:7.2,total:74.8,items:[]})
 assert.equal(cart.discount,7.2)
 assert.equal(cart.total,74.8)
})
