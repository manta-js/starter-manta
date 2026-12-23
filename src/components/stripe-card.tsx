"use client"

import {useEffect, useRef, useState} from "react"
import type {Stripe, StripeCardElement} from "@stripe/stripe-js"

export const stripeProvider = "pp_stripe_stripe"
export type ConfirmCard = (clientSecret:string)=>Promise<void>

// Mount a hosted card element only after the buyer selects Stripe.
// The checkout form never sees a card number, expiry or CVC.
export function useStripeCard(active:boolean) {
  const host=useRef<HTMLDivElement>(null)
  const instance=useRef<{stripe:Stripe;card:StripeCardElement}|null>(null)
  const [complete,setComplete]=useState(false)
  const [problem,setProblem]=useState("")
  useEffect(()=>{
    const target=host.current
    if(!active||!target)return
    let disposed=false
    const key=process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
    async function mount(){
      if(!key?.startsWith("pk_test_"))throw new Error()
      const {loadStripe}=await import("@stripe/stripe-js/pure")
      const stripe=await loadStripe(key)
      if(disposed)return
      if(!stripe||!target)throw new Error()
      const card=stripe.elements().create("card",{hidePostalCode:false,style:{base:{fontSize:"16px",color:"#18181b"}}})
      instance.current={stripe,card}
      card.on("change",event=>{
        if(disposed)return
        setComplete(event.complete&&!event.error)
        setProblem(event.error?.message??"")
      })
      card.on("loaderror",()=>setProblem("Stripe could not load. Refresh before trying again."))
      card.mount(target)
    }
    void mount().catch(()=>{if(!disposed)setProblem("Stripe could not load. Refresh before trying again.")})
    return ()=>{
      disposed=true
      instance.current?.card.destroy()
      instance.current=null
      setComplete(false)
      setProblem("")
    }
  },[active])

  const confirm:ConfirmCard=async secret=>{
    const current=instance.current
    if(!current||!active||!complete)throw new Error("Complete the card details before placing your order.")
    const {stripe,card}=current
    const {paymentIntent:intent}=await stripe.retrievePaymentIntent(secret)
    if(!intent||instance.current!==current)throw new Error("Check the current payment before retrying.")
    if(intent.status==="succeeded"||intent.status==="requires_capture")return
    if(intent.status==="processing")throw new Error("Payment is processing. Check your orders before trying again.")
    if(!["requires_payment_method","requires_confirmation","requires_action"].includes(intent.status))
      throw new Error("This payment cannot be confirmed. Refresh your order.")
    const result=await stripe.confirmCardPayment(secret,intent.status==="requires_payment_method"?{payment_method:{card}}:undefined)
    if(result.error)throw new Error(result.error.message||"Stripe could not confirm this payment.")
    if(!result.paymentIntent||!["succeeded","requires_capture"].includes(result.paymentIntent.status))
      throw new Error("Payment confirmation is pending. Check your orders before trying again.")
  }
  return {ready:!active||complete,confirm,field:active&&<div className="space-y-2">
    <div ref={host} data-testid="stripe-card" className="min-h-12 rounded-md border bg-white p-3"/>
    <p className="text-sm text-muted-foreground">Stripe test mode. Use a test card only.</p>
    {problem&&<p role="alert" className="text-sm">{problem}</p>}
  </div>}
}
