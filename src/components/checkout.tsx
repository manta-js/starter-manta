"use client"

import Image from "next/image"
import type {ReactNode} from "react"
import {ArrowRight} from "lucide-react"
import type {CartLine} from "@/lib/data"
import type {PaymentMethod} from "@/lib/extensions"
import {useDemo} from "@/lib/demo-store"
import {Button} from "@/components/ui/button"
import {Badge} from "@/components/ui/badge"
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card"
import {Label} from "@/components/ui/label"
import {RadioGroup, RadioGroupItem} from "@/components/ui/radio-group"
import {Separator} from "@/components/ui/separator"
import {Notice, ProductPhoto} from "./shared"

export function CheckoutLayout({children}:{children:ReactNode}) {
  return <div className="grid min-w-0 items-start gap-8 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">{children}</div>
}

type PaymentProps = {
  methods:PaymentMethod[]
  value:string
  disabled?:boolean
  total?:number
  credit?:boolean
  onChange:(value:string)=>void
}

export function CheckoutPayment({methods,value,disabled,total,credit,onChange}:PaymentProps) {
  return <div className="space-y-3">
    <Label>Payment</Label>
    {total===0 ? <Notice title={credit?"Covered by Company credit":"No payment due"}>No additional payment session is required for this order.</Notice>
     : !methods.length ? <Notice title="Payment unavailable">No supported payment method is currently available for this order.</Notice>
     : <>
       <RadioGroup aria-label="Payment" value={value} onValueChange={onChange} disabled={disabled}>
         {methods.map(method=><div key={method.id} className="flex items-center gap-3 rounded-md border p-4">
           <RadioGroupItem value={method.id} id={`payment-${method.id}`}/>
           <Label htmlFor={`payment-${method.id}`} className="font-normal">{method.label}</Label>
         </div>)}
       </RadioGroup>
       {methods.some(method=>method.id===value&&method.kind==="test")&&
         <Notice title="Test payment">Medusa authorizes a test payment. No money changes hands.</Notice>}
     </>}
  </div>
}

type ActionProps = {
  placeDisabled:boolean
  onPlace?:()=>void
  placeLabel?:string
}

export function CheckoutActions({placeDisabled,onPlace,placeLabel}:ActionProps) {
  return <Button type={onPlace?"button":"submit"} onClick={onPlace} value="place" size="lg" className="w-full" disabled={placeDisabled}>
    {placeLabel??"Place order"} <ArrowRight />
  </Button>
}

type SummaryProps = {
  lines:CartLine[]
  money:(amount:number)=>string
  subtotal?:number
  discount?:number
  shipping?:number
  tax?:number
  total?:number
  provisional?:boolean
  totalTestId?:string
}

export function CheckoutSummary({lines,money,subtotal,discount,shipping,tax,total,provisional,totalTestId}:SummaryProps) {
  const demo=useDemo()
  return <Card className="min-w-0 shadow-none">
    <CardHeader>
      <CardTitle>Your selection <Badge variant="secondary" className="ml-2">{lines.reduce((sum,line)=>sum+line.quantity,0)}</Badge></CardTitle>
      <CardDescription>{demo.company?.name ?? "Personal shopping"}</CardDescription>
    </CardHeader>
    <CardContent className="grid min-w-0 gap-6">
      {provisional&&<Notice>Your total will update when delivery is calculated.</Notice>}
      {lines.map((line,index)=>{
        const p=demo.productById(line.productId)
        return <div key={line.id??index} className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-3">
          <div className="aspect-[4/5] overflow-hidden bg-muted">
            {line.thumbnail?<Image unoptimized width={64} height={80} className="size-full object-cover" alt={line.title||p?.name||""} src={line.thumbnail}/>:p && <ProductPhoto product={p} variantId={line.variantId} />}
          </div>
          <div className="min-w-0 wrap-anywhere">
            <p className="font-medium">{line.title??p?.name??line.productId}</p>
            <p className="mt-1 text-xs text-muted-foreground">{line.size&&line.size+" · "}Qty {line.quantity}{line.unitPrice!=null&&" × "+money(line.unitPrice)}</p>
          </div>
          <p className="whitespace-nowrap">{line.total==null?"—":money(line.total)}</p>
        </div>
      })}
      <Separator />
      <div className="space-y-3 text-sm tabular-nums">
        {subtotal!=null&&<div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{money(subtotal)}</span></div>}
        {discount!=null&&discount>0&&<div className="flex justify-between"><span className="text-muted-foreground">Discount</span><span>{money(-discount)}</span></div>}
        {(shipping!=null||total==null)&&<div className="flex justify-between"><span className="text-muted-foreground">Delivery</span><span>{shipping==null?"Choose delivery":money(shipping)}</span></div>}
        {tax!=null&&<div className="flex justify-between"><span className="text-muted-foreground">Tax</span><span>{money(tax)}</span></div>}
        <Separator />
        <div className="flex justify-between text-base font-medium" aria-live="polite">
          <span>Total</span>
          {total!=null?<span data-testid={totalTestId}>{money(total)}</span>:<span>Pending delivery</span>}
        </div>
      </div>
    </CardContent>
  </Card>
}
