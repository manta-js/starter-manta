"use client"
import {useEffect,useRef,useState} from "react"
import {useDemo} from "@/lib/demo-store"
import type {CommercialRecord} from "@/lib/data"
import {Button} from "@/components/ui/button"
import {Card,CardHeader,CardTitle,CardContent} from "@/components/ui/card"
import {CheckoutShipping} from "@/components/checkout-shipping"
import {Label} from "@/components/ui/label"
import {Select,SelectTrigger,SelectValue,SelectContent,SelectItem} from "@/components/ui/select"
import {deliveryProfiles,selectDeliveryOption,deliveryMoney,type OfferDelivery} from "./delivery"

export function OfferDeliveryCheckout({record,onObserve,disabled=false,summary=true}:{record:CommercialRecord;disabled?:boolean;summary?:boolean;onObserve:(delivery:OfferDelivery|null)=>void}){
 const demo=useDemo(),[delivery,setDelivery]=useState<OfferDelivery|null>(null),[pending,setPending]=useState(false),[error,setError]=useState(""),[choices,setChoices]=useState<string[]>([])
 const actions=useRef({read:demo.readOfferDelivery,set:demo.setOfferDelivery,onObserve})
 useEffect(()=>{actions.current={read:demo.readOfferDelivery,set:demo.setOfferDelivery,onObserve}},[demo.readOfferDelivery,demo.setOfferDelivery,onObserve])
 const [phone,setPhone]=useState("")
 const [selected,setSelected]=useState("")
 const id=record.id,revision=record.revision
 useEffect(()=>{
  let active=true
  void actions.current.read(id).then(view=>{if(active){setDelivery(view);setChoices(view.selectedOptionIds);actions.current.onObserve(view)}}).catch(failure=>{if(active){setError(failure instanceof Error?failure.message:"Delivery checkout is unavailable");actions.current.onObserve(null)}})
  return()=>{active=false}
 },[id,revision])
 const current=delivery?.revision===revision?delivery:null
 const choose=async(selection:{shippingAddressId?:string;shippingPhone?:string;shippingOptionId?:string;shippingOptionIds?:string[]})=>{
  if(!current||pending)return
  setPending(true);setError("");onObserve(null)
  try{const view=await actions.current.set(id,current,selection);setDelivery(view);setChoices(view.selectedOptionIds);onObserve(view)}
  catch(failure){setDelivery(null);setError(failure instanceof Error?failure.message:"Delivery could not be confirmed. Refresh before trying again.")}
  finally{setPending(false)}
 }
 const refresh=async()=>{
  setPending(true);setError("");onObserve(null);setDelivery(null)
  try{const view=await actions.current.read(id);setDelivery(view);setChoices(view.selectedOptionIds);onObserve(view)}
  catch(failure){setError(failure instanceof Error?failure.message:"Delivery checkout is unavailable")}
  finally{setPending(false)}
 }
 const profiles=current?deliveryProfiles(current):[]

 const reviewed=!selected&&!!current&&choices.length===current.selectedOptionIds.length&&choices.every(id=>current.selectedOptionIds.includes(id))
 const locked=!!record.acceptance||disabled
 return <Card className="min-w-0"><CardHeader className="min-w-0"><CardTitle>Delivery</CardTitle></CardHeader><CardContent className="min-w-0 space-y-4">
  {!current&&!error&&<p role="status">Loading delivery…</p>}
  {error&&<p role="alert" className="text-sm">{error}</p>}
  {current&&<>
   {(profiles.length>0||!current.ready||current.selectedOptionIds.length>0)&&<div className="space-y-2"><Label htmlFor={`offer-address-${id}`}>Company delivery address</Label>
    <Select value={selected||current.selectedAddressId||""} onValueChange={shippingAddressId=>{
      setPhone("")
      if(current.addresses.find(address=>address.id===shippingAddressId)?.hasPhone){
       setSelected("")
       void choose({shippingAddressId})
      }else{
       setSelected(shippingAddressId)
       onObserve(null)
      }
    }} disabled={pending||demo.busy||locked}>
     <SelectTrigger id={`offer-address-${id}`} className="w-full min-w-0 max-w-full text-left whitespace-normal data-[size=default]:h-auto [&>span]:min-w-0 [&>span]:line-clamp-none [&>span]:whitespace-normal"><SelectValue placeholder="Choose a Company address"/></SelectTrigger>
     <SelectContent position="popper" className="max-w-[var(--radix-select-trigger-width)]">{current.addresses.map(address=><SelectItem key={address.id} value={address.id}>{address.label}</SelectItem>)}</SelectContent>
    </Select>{!current.addresses.length&&<p className="text-sm text-muted-foreground">Add a company delivery address in <a className="underline" href={demo.href("/addresses")}>Addresses</a> before continuing.</p>}
   </div>}
   {selected&&<div className="space-y-2">
    <Label htmlFor={`delivery-phone-${id}`}>Phone for this delivery</Label>
    <input id={`delivery-phone-${id}`} className="h-9 w-full rounded-md border px-3 text-sm" type="tel" autoComplete="tel" maxLength={100} value={phone} onChange={event=>setPhone(event.target.value)} />
    <Button disabled={!phone.trim()||pending||demo.busy||locked} onClick={()=>{
      void choose({shippingAddressId:selected,shippingPhone:phone.trim()})
      setSelected("")
      setPhone("")
    }}>Use this address</Button>
   </div>}
   {!selected&&current.selectedAddressId&&profiles.map((profile,index)=><CheckoutShipping key={profile.id}
     name={`shipping-${id}-${profile.id}`} options={profile.options} selected={choices} disabled={pending||demo.busy||locked}
     title={(profile.name&&!/^default shipping profile$/i.test(profile.name)?profile.name:null)??(profiles.length>1?`Shipment ${index+1}`:"Delivery method")}
     money={amount=>deliveryMoney(amount,current.currency)}
     onSelect={optionId=>{
       const next=selectDeliveryOption(current,choices,optionId)
       setChoices(next);onObserve(null)
       if(profiles.every(group=>group.options.some(item=>next.includes(item.id))))void choose({shippingOptionIds:next})
     }}/>)}
   {pending&&<p role="status" className="text-sm text-muted-foreground">Updating delivery…</p>}
   {current.selectedAddressId&&!current.options.length&&!current.ready&&!pending&&<p className="text-sm text-muted-foreground">No delivery method is available for this address. Choose another address or contact your account team.</p>}
   {summary&&current.ready&&reviewed&&!pending&&<>
   {current.shippingTotal!==undefined&&<div className="flex justify-between text-sm"><span>Delivery</span><span>{deliveryMoney(current.shippingTotal,current.currency)}</span></div>}
   <div className="flex justify-between font-medium"><span>Final total</span><span>{deliveryMoney(current.total,current.currency)}</span></div>
   </>}
  </>}
  {error&&<Button variant="outline" disabled={pending||demo.busy} onClick={()=>void refresh()}>Refresh delivery and total</Button>}
 </CardContent></Card>
}
