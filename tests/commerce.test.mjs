import test from "node:test"
import assert from "node:assert/strict"
import { canShop, canRequestQuote } from "../src/lib/commerce.ts"

test("personal identity in private B2B does not enable personal shopping", () => {
  assert.equal(canShop("b2b", "personal"), false)
  assert.equal(canShop("b2b", "atelier"), true)
  assert.equal(canShop("mixed", "personal"), true)
  assert.equal(canShop("b2c", "atelier"), false)
})
test("quote creation is distinct from installed history and personal identity", () => {
  assert.equal(canRequestQuote("atelier", true, false), false)
  assert.equal(canRequestQuote("personal", true, true), false)
  assert.equal(canRequestQuote("atelier", false, true), false)
  assert.equal(canRequestQuote("atelier", true, true), true)
})
