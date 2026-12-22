import test from "node:test"
import assert from "node:assert/strict"
import type { CommercialRecord } from "../src/lib/data.ts"
import { needsReview, isClosedProposal } from "../src/features/negotiation/review.ts"

const record = (status: CommercialRecord["status"], orderId?: string) =>
  ({ status, orderId } as CommercialRecord)

test("only an open offer awaiting the buyer counts as a review", () => {
  const ready = record("Ready to accept")
  const rest = [
    record("Ready to accept", "order_1"), record("Accepted"), record("In review"),
    record("Expired"), record("Declined"), record("Cancelled"), record("Withdrawn"),
  ]
  assert.deepEqual([...rest, ready].filter(needsReview), [ready])
})

test("only closed proposals are muted", () => {
  for (const status of ["In review", "Ready to accept", "Accepted"] as const) {
    assert.equal(isClosedProposal(record(status)), false)
  }
  for (const status of ["Expired", "Declined", "Cancelled", "Withdrawn"] as const) {
    assert.equal(isClosedProposal(record(status)), true)
  }
  assert.equal(isClosedProposal(record("Accepted", "order_1")), true)
})
