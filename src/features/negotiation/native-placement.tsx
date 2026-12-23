"use client"
import {useState} from "react"
import {useDemo} from "@/lib/demo-store"
import type {CommercialRecord} from "@/lib/data"
import {Button} from "@/components/ui/button"
import {Card, CardHeader, CardTitle, CardDescription, CardContent} from "@/components/ui/card"
import {Notice} from "@/components/shared"
import {nativePlacementView, placementAuthority, type PlacementObservation} from "./placement-authority"
import {PlacementNotice} from "./placement-notice"
export function DraftPlacementPanel({record,providerId,confirmCard}:{record:CommercialRecord;providerId?:string;confirmCard?:import("@/components/stripe-card").ConfirmCard}){
 const demo=useDemo(),[pending,setPending]=useState(false),[error,setError]=useState("")
 const [placement,setPlacement]=useState<PlacementObservation|null>(null)
 const view=nativePlacementView(record,placement)
 const place=async()=>{
  if(pending||!record.revision||!view.canPlace)return
  setPending(true);setError("")
  try{const result=await demo.placeOffer(record.id,record.revision,undefined,providerId,confirmCard);if(result?.placement)setPlacement({authority:placementAuthority(record),reply:result.placement});if(!result?.orderId&&!result?.pending)throw new Error("Order placement could not be confirmed. Refresh this offer before trying again.")}
  catch(failure){setError(failure instanceof Error?failure.message:"The purchase could not be confirmed.")}finally{setPending(false)}
 }
 return <Card><CardHeader><CardTitle>{view.finalizing?"Finish order confirmation":"Complete your order"}</CardTitle><CardDescription>{view.finalizing?"Finish confirming the existing order.":"Your proposal is accepted. Your order still needs confirmation."}</CardDescription></CardHeader><CardContent className="space-y-4">
  {error&&<p role="alert">{error}</p>}
  {view.companyPaymentFlow&&<Notice title="Company payment options">Use the payment flow configured for this offer to review its terms and place the order.</Notice>}
  <PlacementNotice view={view}/>
  <div className="flex flex-wrap gap-2"><Button disabled={pending||demo.busy||!!error||!view.canPlace} onClick={()=>void place()}>{view.finalizing?"Resume order confirmation":view.resume?"Resume order placement":"Place order"}</Button><Button variant="outline" disabled={pending||demo.busy} onClick={()=>{setError("");void demo.refreshCommercial().catch(failure=>setError(failure instanceof Error?failure.message:"Refresh failed"))}}>Refresh purchase</Button></div>
 </CardContent></Card>
}
