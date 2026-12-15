"use client"
import {useEffect,useRef,useState} from "react"
import {useDemo} from "@/lib/demo-store"
import type {CommercialRecord} from "@/lib/data"
import {Button} from "@/components/ui/button"
import {Card,CardHeader,CardTitle,CardDescription,CardContent} from "@/components/ui/card"
import {Label} from "@/components/ui/label"
import {Select,SelectTrigger,SelectValue,SelectContent,SelectItem} from "@/components/ui/select"
import {deliveryProfiles,selectDeliveryOption,deliveryMoney,type OfferDelivery} from "./delivery"

export function OfferDeliveryCheckout({record,onObserve}:{record:CommercialRecord;onObserve:(delivery:OfferDelivery|null)=>void}){
 const demo=useDemo(),[delivery,setDelivery]=useState<OfferDelivery|null>(null),[pending,setPending]=useState(false),[error,setError]=useState(""),[choices,setChoices]=useState<string[]>([])
 const actions=useRef({read:demo.readOfferDelivery,set:demo.setOfferDelivery,onObserve})
 useEffect(()=>{actions.current={read:demo.readOfferDelivery,set:demo.setOfferDelivery,onObserve}},[demo.readOfferDelivery,demo.setOfferDelivery,onObserve])
 const id=record.id,revision=record.revision
 useEffect(()=>{
  let active=true
  void actions.current.read(id).then(view=>{if(active){setDelivery(view);setChoices(view.selectedOptionIds);actions.current.onObserve(view)}}).catch(failure=>{if(active){setError(failure instanceof Error?failure.message:"Delivery checkout is unavailable");actions.current.onObserve(null)}})
  return()=>{active=false}
 },[id,revision])
 const current=delivery?.revision===revision?delivery:null
 const choose=async(selection:{shippingAddressId?:string;shippingOptionId?:string;shippingOptionIds?:string[]})=>{
  if(!current||pending)return
  setPending(true);setError("");onObserve(null)
  try{const view=await actions.current.set(id,current,selection);setDelivery(view);setChoices(view.selectedOptionIds);onObserve(view)}
  catch(failure){setDelivery(null);setError(failure instanceof Error?failure.message:"Delivery could not be confirmed. Refresh before trying again.")}
  finally{setPending(false)}
 }
 const refresh=async()=>{
  setPending(true);setError("");onObserve(null)
  try{const view=await actions.current.read(id);setDelivery(view);setChoices(view.selectedOptionIds);onObserve(view)}
  catch(failure){setError(failure instanceof Error?failure.message:"Delivery checkout is unavailable")}
  finally{setPending(false)}
 }
 const profiles=current?deliveryProfiles(current):[]
 const complete=profiles.length>0&&profiles.every(profile=>profile.options.some(option=>choices.includes(option.id)))
 const reviewed=!!current&&choices.length===current.selectedOptionIds.length&&choices.every(id=>current.selectedOptionIds.includes(id))
 const locked=!!record.acceptance
 return <Card><CardHeader><CardTitle>Delivery checkout</CardTitle><CardDescription>Choose your Company delivery address and delivery method. Review the final total before accepting.</CardDescription></CardHeader><CardContent className="space-y-4">
  {!current&&!error&&<p role="status">Loading delivery…</p>}
  {error&&<p role="alert" className="text-sm">{error}</p>}
  {current&&<>
   {(profiles.length>0||!current.ready||current.selectedOptionIds.length>0)&&<div className="space-y-2"><Label htmlFor={`offer-address-${id}`}>Company delivery address</Label>
    <Select value={current.selectedAddressId??""} onValueChange={shippingAddressId=>void choose({shippingAddressId})} disabled={pending||demo.busy||locked}>
     <SelectTrigger id={`offer-address-${id}`} className="w-full"><SelectValue placeholder="Choose a Company address"/></SelectTrigger>
     <SelectContent>{current.addresses.map(address=><SelectItem key={address.id} value={address.id}>{address.label}</SelectItem>)}</SelectContent>
    </Select>{!current.addresses.length&&<p className="text-sm text-muted-foreground">Add a Company shipping address in your account before continuing.</p>}
   </div>}
   {profiles.map((profile,index)=><div key={profile.id} className="space-y-2"><Label htmlFor={`offer-option-${id}-${index}`}>{profile.name??(profiles.length>1?`Shipment ${index+1}`:"Delivery method")}</Label>
    <Select value={profile.options.find(option=>choices.includes(option.id))?.id??""} onValueChange={shippingOptionId=>{setChoices(selected=>selectDeliveryOption(current,selected,shippingOptionId));onObserve(null)}} disabled={pending||demo.busy||locked||!current.selectedAddressId}>
     <SelectTrigger id={`offer-option-${id}-${index}`} className="w-full"><SelectValue placeholder="Choose a delivery method"/></SelectTrigger>
     <SelectContent>{profile.options.map(option=><SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>)}</SelectContent>
    </Select>
   </div>)}
   {current.selectedAddressId&&!current.options.length&&!current.ready&&<p className="text-sm text-muted-foreground">No delivery method is available for this address. Choose another address or contact your account team.</p>}
   {!locked&&profiles.length>0&&<Button disabled={pending||demo.busy||!complete} onClick={()=>void choose({shippingOptionIds:choices})}>Review delivery and final total</Button>}
   {current.selectedOptionIds.length>0&&reviewed&&current.shippingTotal!==undefined&&<div className="flex justify-between text-sm"><span>Delivery</span><span>{deliveryMoney(current.shippingTotal,current.currency)}</span></div>}
   <div className="flex justify-between font-medium"><span>{current.ready&&reviewed?"Final total":"Current total — delivery pending"}</span><span>{deliveryMoney(current.total,current.currency)}</span></div>
   {current.ready&&reviewed&&<p role="status" className="text-sm text-muted-foreground">{locked?"Delivery is fixed in your accepted offer.":"Delivery is ready. Accepting confirms this final total."}</p>}
  </>}
  <Button variant="outline" disabled={pending||demo.busy} onClick={()=>void refresh()}>Refresh delivery and total</Button>
 </CardContent></Card>
}
