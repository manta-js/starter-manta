import type { CommercialRecord } from "@/lib/data"

export function needsReview(record: CommercialRecord) {
  return !record.orderId && record.status === "Ready to accept"
}

export function isClosedProposal(record: CommercialRecord) {
  return Boolean(record.orderId) ||
    ["Expired", "Declined", "Cancelled", "Withdrawn"].includes(record.status)
}
