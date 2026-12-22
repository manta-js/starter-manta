"use client"
import { needsReview } from "../negotiation/review"
import type {CommercialRecord} from "@/lib/data"
import {money} from "@/lib/data"
import {useDemo} from "@/lib/demo-store"
import {Button} from "@/components/ui/button"
import {Card, CardContent} from "@/components/ui/card"
import Link from "next/link"
import {ArrowRight} from "lucide-react"
export function proposalAccountMetric(records:CommercialRecord[],scope:string,business:boolean){if(!business)return;return {label:"Proposals",value:records.filter(record=>needsReview(record)&&record.company===scope).length,detail:"Ready to review"}}
export function ProposalAccountHighlights(){const demo=useDemo(),proposals=demo.business?demo.commercial.filter(record=>record.company===demo.scope&&needsReview(record)):[];return <>      {proposals.length > 0 && demo.salesProposals && (
        <Card className="shadow-none">
          <CardContent className="flex flex-wrap items-center justify-between gap-5 py-5">
            <div className="space-y-1">
              <p className="eyebrow">Your account team</p>
              <p className="font-medium">A proposal is ready for you.</p>
              <p className="text-xs text-muted-foreground">
                {proposals[0].title} · {money(proposals[0].total)}
              </p>
            </div>
            <Button asChild variant="outline">
              <Link href={demo.href(`/sales-proposals/${encodeURIComponent(proposals[0].id)}`)}>
                Review proposal
                <ArrowRight />
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}</>}
