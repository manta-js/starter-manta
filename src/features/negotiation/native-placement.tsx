"use client"
import {useState} from "react"
import {useDemo} from "@/lib/demo-store"
import type {CommercialRecord} from "@/lib/data"
import {Button} from "@/components/ui/button"
import {Card, CardHeader, CardTitle, CardDescription, CardContent} from "@/components/ui/card"
import {Notice} from "@/components/shared"
export function DraftPlacementPanel({record}:{record:CommercialRecord}){
 const demo=useDemo(),[pending,setPending]=useState(false),[error,setError]=useState("")
 const [placement,setPlacement]=useState<{state:string;resumeAvailable:boolean;requiresAction:boolean}|null>(null)
 const finalizing=record.placement?.finalizationAvailable===true&&record.placement.resumeAvailable===true
 const companyPaymentFlow=!finalizing&&!!record.paymentOptions?.length
 const place=async()=>{
  if(pending||!record.revision)return
  setPending(true);setError("")
  try{const result=await demo.placeOffer(record.id,record.revision);if(result?.placement)setPlacement(result.placement);if(!result?.orderId&&!result?.pending)throw new Error("Order placement could not be confirmed. Refresh this offer before trying again.")}
  catch(failure){setError(failure instanceof Error?failure.message:"The purchase could not be confirmed.")}finally{setPending(false)}
 }
 return <Card><CardHeader><CardTitle>{finalizing?"Finish order confirmation":"Place this purchase"}</CardTitle><CardDescription>{finalizing?"Resume the native order confirmation.":"The accepted offer remains a native Draft until an authorised Buyer places it."}</CardDescription></CardHeader><CardContent className="space-y-4">
  {error&&<p role="alert">{error}</p>}
  {companyPaymentFlow&&<Notice title="Company payment options">Use the payment flow configured for this offer to review its terms and place the order.</Notice>}
  {placement&&<Notice title={placement.state==="reconciliation_required"?"Payment needs review":"Order not yet placed"}>{placement.requiresAction?"The payment provider requires an additional action.":"This payment attempt is still pending. Refresh its status before resuming."}</Notice>}
  <div className="flex flex-wrap gap-2"><Button disabled={pending||demo.busy||!!error||companyPaymentFlow||placement?.state==="reconciliation_required"} onClick={()=>void place()}>{finalizing?"Resume order confirmation":placement?.resumeAvailable||record.placementActions?.includes("resume_placement")?"Resume order placement":"Place order"}</Button><Button variant="outline" disabled={pending||demo.busy} onClick={()=>{setPlacement(null);setError("");void demo.refreshCommercial()}}>Refresh purchase</Button></div>
 </CardContent></Card>
}
