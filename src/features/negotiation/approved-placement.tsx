"use client"
import {nativePlacementView, placementAuthority, type PlacementObservation} from "./placement-authority"
import {PlacementNotice} from "./placement-notice"
import {useEffect, useRef, useState} from "react"
import Link from "next/link"
import {useDemo} from "@/lib/demo-store"
import type {CommercialRecord} from "@/lib/data"
import type {DraftApprovalStatus} from "@/lib/approvals"
import {readDraftAuthority} from "@/lib/draft-authority-read"
import {Button} from "@/components/ui/button"
import {Card, CardHeader, CardTitle, CardDescription, CardContent} from "@/components/ui/card"
import {Badge} from "@/components/ui/badge"
import {Notice} from "@/components/shared"
const message=(error:unknown)=>error instanceof Error?error.message:"The purchase could not be confirmed. Refresh before trying again."
export function DraftPlacementPanel({record,providerId,confirmCard}:{record:CommercialRecord;providerId?:string;confirmCard?:import("@/components/stripe-card").ConfirmCard}){
 const demo=useDemo(),api=useRef(demo.approvalAction),[epoch,setEpoch]=useState(0)
 const [status,setStatus]=useState<DraftApprovalStatus|null>(null),[loading,setLoading]=useState(true),[pending,setPending]=useState(false),[error,setError]=useState("")
 const [placement,setPlacement]=useState<PlacementObservation|null>(null)
 const view=nativePlacementView(record,placement)
 const enabled=demo.extensions.approvals?.read===true
 const finalizing=view.finalizing
 const draftOrderId=record.draftOrderId,acceptanceId=record.acceptance?.id,revision=record.revision
 useEffect(()=>{api.current=demo.approvalAction},[demo.approvalAction])
 useEffect(()=>{
  let canceled=false
  const authorityRead=new AbortController()
  const frame=window.requestAnimationFrame(()=>{
   setStatus(null);setError("");setLoading(enabled&&!finalizing)
   if(finalizing){setPlacement(null);return}
   if(!enabled||!draftOrderId||!acceptanceId||!revision)return
   void readDraftAuthority(api.current,{scope:demo.scope,draftOrderId,revision,propositionId:record.id,acceptanceId},authorityRead.signal).then(value=>{if(!canceled)setStatus(value as DraftApprovalStatus)}).catch(failure=>{if(!canceled)setError(message(failure))}).finally(()=>{if(!canceled)setLoading(false)})
  })
  return()=>{canceled=true;authorityRead.abort();window.cancelAnimationFrame(frame)}
 },[demo.scope,record.id,draftOrderId,acceptanceId,revision,enabled,finalizing,epoch])
 const request=status?.request,terminal=request?.status==="rejected"||request?.status==="invalidated"
 const companyPaymentFlow=view.companyPaymentFlow
 const canPlace=view.canPlace&&(finalizing||!enabled||status?.can_place===true)
 const ask=async()=>{
  if(pending||!draftOrderId||!revision)return
  setPending(true);setError("")
  try{await demo.approvalAction("requestDraft",{draftOrderId,revision});setEpoch(value=>value+1)}catch(failure){setError(message(failure))}finally{setPending(false)}
 }
 const place=async()=>{
  if(pending||!revision||!canPlace)return
  setPending(true);setError("")
  try{const result=await demo.placeOffer(record.id,revision,undefined,providerId,confirmCard);if(result?.placement)setPlacement({authority:placementAuthority(record),reply:result.placement});if(!result?.orderId&&!result?.pending)throw new Error("Order placement could not be confirmed. Refresh this offer before trying again.");setEpoch(value=>value+1)}catch(failure){setError(message(failure))}finally{setPending(false)}
 }
 return <Card><CardHeader><CardTitle>{finalizing?"Finish order confirmation":"Offer accepted"}</CardTitle><CardDescription>{finalizing?"The native order has already been created. Resume to finish recording its original authorisation; this does not place another order.":status?.approval_required?"A company admin must review this purchase.":"Your order has not been placed yet. Place your order to finish."}</CardDescription></CardHeader><CardContent className="space-y-4">
  {loading&&<p role="status" className="text-sm">Checking purchase authority…</p>}
  {error&&<p role="alert" className="text-sm">{error}</p>}
  {status&&<dl className="grid grid-cols-2 gap-3 text-sm"><dt>Purchase amount</dt><dd>{status.amount} {status.currency_code.toUpperCase()}</dd><dt>Purchase rule</dt><dd>{status.mode==="always"?"Approval required":status.limit===null?"Unlimited":`${status.limit} ${status.currency_code.toUpperCase()} per ${status.mode==="monthly"?"month":"order"}`}</dd>{status.mode==="monthly"&&status.remaining!==null&&<><dt>Remaining ({status.period.slice(0,7)} UTC)</dt><dd>{status.remaining} {status.currency_code.toUpperCase()}</dd></>}</dl>}
  {request&&<div className="space-y-2"><Badge variant="secondary">{request.status}</Badge>{status?.blocked_reason==="another_requester"?<p className="text-sm">Another Buyer is requesting approval for this offer.</p>:<Button asChild size="sm" variant="outline"><Link href={`${demo.href("/approvals")}?approval_id=${encodeURIComponent(request.id)}`}>Open approval request</Link></Button>}</div>}
  {status?.blocked_reason==="payment_reconciliation"&&<Notice title="Payment needs review">A previous payment attempt is still unresolved. Its reserved authority is retained until reconciliation.</Notice>}
  {enabled&&status?.approval_required&&(!request||terminal)&&!status.blocked_reason&&<Button disabled={pending||demo.busy||loading||!demo.extensions.approvals?.canInitiate} onClick={()=>void ask()}>Request approval</Button>}

  {companyPaymentFlow&&<Notice title="Company payment options">Use the payment flow configured for this offer to review its terms and place the order.</Notice>}
  <PlacementNotice view={view}/>
  <div className="flex flex-wrap gap-2"><Button disabled={pending||demo.busy||loading||!!error||!canPlace||companyPaymentFlow||(view.reconciliation&&!view.finalizing)} onClick={()=>void place()}>{finalizing?"Resume order confirmation":view.resume?"Resume order placement":"Place order"}</Button><Button variant="outline" disabled={pending||demo.busy} onClick={()=>{setEpoch(value=>value+1);void demo.refreshCommercial().catch(failure=>setError(message(failure)))}}>Refresh purchase</Button></div>
 </CardContent></Card>
}
