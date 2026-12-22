"use client"
import { CommercialPage } from "@/features/negotiation/screens"

export function SalesProposalsPage() {
  return <CommercialPage copy={{
    title: "Proposals",
    description: "Review proposals from your sales team and follow your requests for quotes or help.",
    tableTitle: "Proposals and requests",
    emptyTitle: "No proposals yet",
    emptyDescription: "You can request a quote or ask for help from your cart.",
  }} />
}
