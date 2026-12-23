import test from "node:test"
import assert from "node:assert/strict"
import { recoverStripeCheckout } from "../src/lib/server/stripe-session.ts"

const review = {token:"signed", providerId:"pp_stripe_stripe", stripeFingerprint:"verified", stripeCartId:"cart_1"}
const input = {providerId:review.providerId, stripeConfirmed:true, reviewToken:review.token}
const done = {id:"cart_1", completed_at:"2026-12-22T00:00:00.000Z"}

test("a Stripe webhook can finish the reviewed cart before or during browser confirmation", async () => {
  for (const active of ["cart_1",undefined]) {
    const calls: string[] = []
    const result = await recoverStripeCheckout(review,input,active,
      async id => {calls.push("read "+id);return done},
      async id => {calls.push("replay "+id);return {order:{id:"order_1"}}})
    assert.deepEqual(result,{order:{id:"order_1"}})
    assert.deepEqual(calls,["read cart_1","replay cart_1"])
  }
})

test("recovery requires the signed review, Stripe callback and original workspace cart", async () => {
  const deny = async (): Promise<never> => assert.fail("unexpected request")
  for (const patch of [{reviewToken:"other"},{providerId:"pp_system_default"},{stripeConfirmed:false}]) {
    assert.equal(await recoverStripeCheckout(review,{...input,...patch},"cart_1",deny,deny),undefined)
  }
  assert.equal(await recoverStripeCheckout(review,input,"cart_2",deny,deny),undefined)
  assert.equal(await recoverStripeCheckout(undefined,input,"cart_1",deny,deny),undefined)
  assert.equal(await recoverStripeCheckout({...review,stripeFingerprint:undefined},input,"cart_1",deny,deny),undefined)
  for(const cart of [{...done,id:"cart_2"},{...done,completed_at:null},{id:"cart_1"}]) {
    assert.equal(await recoverStripeCheckout(review,input,"cart_1",async()=>cart,deny),undefined)
  }
  await assert.rejects(recoverStripeCheckout(review,input,"cart_1",async()=>{throw new Error("forbidden")},deny),/forbidden/)
})
