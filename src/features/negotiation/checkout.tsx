"use client"

import {showProposalPayment} from "./placement-authority"
import {stripeProvider,useStripeCard} from "@/components/stripe-card"
import {useState} from "react"
import {DraftPlacementPanel} from "@manta/features.client"
import {Button} from "@/components/ui/button"
import {Card, CardContent} from "@/components/ui/card"
import {CheckoutLayout, CheckoutSummary, CheckoutActions, CheckoutPayment} from "@/components/checkout"
import type {CommercialRecord} from "@/lib/data"
import {useDemo} from "@/lib/demo-store"
import {deliveryMoney, offerDeliveryReady, type OfferDelivery} from "./delivery"
import {OfferDeliveryCheckout} from "./delivery-checkout"

export function ProposalCheckout({record}:{record:CommercialRecord}) {
 const demo=useDemo()
 const [delivery,setDelivery]=useState<OfferDelivery|null>(null)
 const [submitting,setSubmitting]=useState(false)
 const [error,setError]=useState("")
 const [revision]=useState(record.revision)
 const accepted=record.status==="Accepted" && !!record.acceptance
 const finalizing=record.placement?.finalizationAvailable===true
 const ready=finalizing||offerDeliveryReady(record,delivery)
 const deferred=record.deliveryDeferred&&!finalizing
 const total=accepted?record.acceptedTotal??delivery?.total??record.total:delivery?.total??record.total
 const money=(amount:number)=>deliveryMoney(amount,delivery?.currency||demo.company?.currencyCode||"EUR")
 const otherPaymentFlow=!finalizing&&!!record.paymentOptions?.length
 const approval=demo.extensions.approvals?.read===true
 const [payment,setPayment]=useState("")
 const methods=demo.extensions.paymentMethods.filter(method=>(method.kind==="test"&&method.id==="pp_system_default")||(method.kind==="stripe"&&method.id===stripeProvider))
 const providerId=finalizing||ready&&total===0?"":methods.find(method=>method.id===payment)?.id??methods[0]?.id??""
 const showPayment=showProposalPayment(record,approval,accepted)
 const stripe=useStripeCard(showPayment&&providerId===stripeProvider&&!otherPaymentFlow&&record.company===demo.company?.id&&!record.orderId)
 const canPay=!showPayment||finalizing||total===0||!!providerId
 const available=ready&&canPay&&!submitting&&!demo.busy&&!error&&!otherPaymentFlow&&!!revision
 const allowed=available&&stripe.ready&&record.allowedActions?.includes("accept")
 if(record.orderId||record.company!==demo.company?.id)return null
 if(record.revision!==revision||(!accepted&&record.status!=="Ready to accept")){
  return <p role="alert">This proposal has changed. Return to the proposal and review its latest terms.</p>
 }
 async function submit(){
  if(!allowed||!revision)return
  setSubmitting(true)
  try {
   if(approval){
    await demo.updateRecord(record.id,"Accepted",delivery)
    return
   }
   const result=await demo.placeOffer(record.id,revision,{delivery,total},providerId||undefined,stripe.confirm)
   if(!result?.orderId&&!result?.pending)throw new Error("Order confirmation is unavailable. Refresh to check the latest status.")
  } catch(failure){
   setError(failure instanceof Error?failure.message:"Check the latest status before trying again.")
  } finally {setSubmitting(false)}
 }
 return <CheckoutLayout>
  <div className="min-w-0 space-y-6">
   {deferred&&<OfferDeliveryCheckout record={record} disabled={submitting} onObserve={setDelivery} summary={false}/>}
   {!finalizing&&<Card className="shadow-none">
    <CardContent className="grid gap-5">
     <div data-testid="proposal-payment">
      {otherPaymentFlow?<p role="alert">Use your company’s payment flow for this order.</p>:
       showPayment&&<CheckoutPayment methods={methods} value={providerId} disabled={demo.busy||submitting}
        onChange={setPayment} total={ready?total:undefined}/>}
      {stripe.field}
     </div>
     {error&&<div className="space-y-2"><p role="alert">{error}</p><Button variant="outline" onClick={()=>window.location.reload()}>Refresh status</Button></div>}
     {submitting?<p role="status">Submitting your order…</p>:!otherPaymentFlow&&<>
      {!accepted&&<CheckoutActions placeDisabled={!allowed} onPlace={()=>void submit()}
        placeLabel={approval?"Continue to checkout confirmation":undefined}/>}
      {!approval&&!accepted&&available&&<p className="text-sm text-muted-foreground">Placing your order accepts this proposal at the final total shown.</p>}
     </>}
    </CardContent>
   </Card>}
   {accepted&&stripe.ready&&(available||finalizing)&&!submitting&&!error&&!otherPaymentFlow&&<DraftPlacementPanel record={record} providerId={providerId||undefined} confirmCard={stripe.confirm}/>}
  </div>
  <CheckoutSummary lines={record.lines} money={money} provisional={!ready}
    subtotal={delivery?.subtotal} shipping={ready?delivery?.shippingTotal:undefined}
    tax={ready?delivery?.taxTotal:undefined} total={ready?total:undefined} totalTestId="proposal-checkout-total"/>
 </CheckoutLayout>
}
