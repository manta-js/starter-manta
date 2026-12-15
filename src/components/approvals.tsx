"use client"
import {useEffect, useRef, useState} from "react"
import {useSearchParams} from "next/navigation"
import Link from "next/link"
import {toast} from "sonner"
import {useDemo} from "@/lib/demo-store"
import {approvalLandingDestination} from "@/lib/auth-navigation"
import type {ApprovalRequest, ApprovalPolicy} from "@/lib/approvals"
import {Button} from "@/components/ui/button"
import {Input} from "@/components/ui/input"
import {Label} from "@/components/ui/label"
import {Select, SelectTrigger, SelectValue, SelectContent, SelectItem} from "@/components/ui/select"
import {Card, CardHeader, CardTitle, CardDescription, CardContent} from "@/components/ui/card"
import {Table, TableHeader, TableBody, TableHead, TableRow, TableCell} from "@/components/ui/table"
import {Badge} from "@/components/ui/badge"
import {EmptyPanel, Notice, PageHeader} from "./shared"
import {LoginPage} from "./content"
const message=(error:unknown)=>error instanceof Error?error.message:"The approval operation could not be confirmed. Refresh before trying again."
const scalar=(value:unknown)=>typeof value==="string"||typeof value==="number"?String(value):"—"
const date=(value?:string|null)=>value&&Number.isFinite(Date.parse(value))?new Date(value).toLocaleString():"—"
const object=(value:unknown):Record<string,unknown>=>value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{}

export function ApprovalLanding(){
 const demo=useDemo(),params=useSearchParams()
 const destination=approvalLandingDestination(params.toString(),demo.companies.map(company=>company.id))
 useEffect(()=>{if(demo.signedIn&&destination)demo.go(destination)},[demo.signedIn,destination,demo])
 if(!demo.signedIn)return <LoginPage/>
 if(!destination)return <EmptyPanel title="Approval link unavailable." description="Choose the account invited to review this purchase. Company access is checked again when opening the request." href="/account" action="Your account"/>
 return <p role="status" className="p-6 text-sm">Opening your Company approval…</p>
}

export function CartApprovalPanel({reviewed}:{reviewed:boolean}){
 const demo=useDemo(),[pending,setPending]=useState(false),[error,setError]=useState("")
 if(!demo.business)return null
 if(!demo.extensions.approvals?.read)return demo.company?.role==="employee"?<Notice title="Company Admin required">You can prepare this order. A Company Admin must place it.</Notice>:null
 const status=demo.extensions.approvalCart,request=status?.request
 const terminal=request?.status==="rejected"||request?.status==="invalidated"
 const canAsk=status?.approval_required&&(!request||terminal)&&!status.blocked_reason&&!demo.extensions.paymentPrepared
 const ask=async()=>{setPending(true);setError("");try{await demo.requestApproval()}catch(failure){setError(message(failure))}finally{setPending(false)}}
 return <Card><CardHeader><CardTitle>Purchase approval</CardTitle><CardDescription>Monthly authority is checked again on the server before payment is prepared.</CardDescription></CardHeader><CardContent className="space-y-4">
  {(error||demo.extensions.approvalError)&&<p role="alert" className="text-sm">{error||demo.extensions.approvalError}</p>}
  {status&&<>
   <dl className="grid grid-cols-2 gap-3 text-sm"><dt className="text-muted-foreground">Purchase amount</dt><dd>{status.amount} {status.currency_code.toUpperCase()}</dd><dt className="text-muted-foreground">Monthly allowance</dt><dd>{status.limit===null?"Unlimited":`${status.limit} ${status.currency_code.toUpperCase()}`}</dd>{status.limit!==null&&<><dt className="text-muted-foreground">Period (UTC)</dt><dd>{status.period.slice(0,7)}</dd><dt className="text-muted-foreground">Committed</dt><dd>{status.committed}</dd><dt className="text-muted-foreground">Reserved</dt><dd>{status.reserved}</dd><dt className="text-muted-foreground">Remaining</dt><dd>{status.remaining}</dd></>}</dl>
   {!reviewed&&<p className="text-sm text-muted-foreground">Review delivery, taxes and the final total before requesting approval.</p>}
   {request?<div className="space-y-2"><Badge variant="secondary">{request.status}</Badge><p className="text-sm">{status.blocked_reason==="another_requester"?"Another Buyer has requested approval for this shared cart.":request.status==="pending"?"A different Company Admin must review this request before you prepare payment.":terminal?"This request is no longer active. You can revise the purchase and request approval again.":status.can_place?"Approved. Review this unchanged order to prepare payment, then place it.":"This request must be resolved before another Buyer can take over the cart."}</p>{status.blocked_reason!=="another_requester"&&<Button asChild size="sm" variant="outline"><Link href={`${demo.href("/approvals")}?approval_id=${encodeURIComponent(request.id)}`}>Open request</Link></Button>}</div>:null}
   {canAsk&&<Button disabled={pending||demo.busy||!reviewed||!demo.extensions.approvals.canInitiate} onClick={()=>void ask()}>Request approval</Button>}
   {status.can_place&&(!request||terminal)&&<p className="text-sm text-muted-foreground">You can place this order within your current authority.</p>}
  </>}
  {!status&&!demo.extensions.approvalError&&<p className="text-sm text-muted-foreground">Add products and review your Company cart to see its approval requirement.</p>}
  <Button size="sm" variant="outline" disabled={demo.busy||pending} onClick={()=>void demo.refresh()}>Refresh status</Button>
 </CardContent></Card>
}

export function ApprovalsPage(){
 const demo=useDemo(),params=useSearchParams(),id=params.get("approval_id")||"",api=useRef(demo.approvalAction)
 useEffect(()=>{api.current=demo.approvalAction},[demo.approvalAction])
 const admin=demo.company?.role==="admin",currency=demo.company?.currencyCode||""
 const [rows,setRows]=useState<ApprovalRequest[]>([]),[detail,setDetail]=useState<ApprovalRequest|null>(null),[policies,setPolicies]=useState<ApprovalPolicy[]>([])
 const [offset,setOffset]=useState(0),[count,setCount]=useState(0),[policyOffset,setPolicyOffset]=useState(0),[policyCount,setPolicyCount]=useState(0),[filter,setFilter]=useState("all"),[buyerFilter,setBuyerFilter]=useState("all")
 const [loading,setLoading]=useState(true),[pending,setPending]=useState(false),[error,setError]=useState(""),[epoch,setEpoch]=useState(0),[buyerId,setBuyerId]=useState(""),[limit,setLimit]=useState("0")
 const available=demo.business&&demo.extensions.approvals?.read===true
 useEffect(()=>{
  let canceled=false
  if(!available)return
  const frame=window.requestAnimationFrame(()=>{
  setLoading(true);setError("");setDetail(null)
  const load=async()=>{
   if(id){const value=await api.current("detail",{approvalId:id});const request=value.approval as ApprovalRequest;if(!request?.id||request.company_id!==demo.scope||typeof request.amount!=="string")throw new Error("Incomplete approval response");if(!canceled)setDetail(request)}
   else{const [page,policyPage]=await Promise.all([api.current("index",{offset,...(filter==="all"?{}:{status:filter}),...(buyerFilter==="all"?{}:{buyerId:buyerFilter})}),api.current("policies",{offset:policyOffset})]);if(!Array.isArray(page.approvals)||!Number.isSafeInteger(page.count)||!Array.isArray(policyPage.policies)||!Number.isSafeInteger(policyPage.count))throw new Error("Incomplete approval pagination");if(!canceled){setRows(page.approvals as ApprovalRequest[]);setCount(Number(page.count));setPolicies(policyPage.policies as ApprovalPolicy[]);setPolicyCount(Number(policyPage.count))}}
  }
  void load().catch(failure=>{if(!canceled)setError(message(failure))}).finally(()=>{if(!canceled)setLoading(false)})
  })
  return()=>{canceled=true;window.cancelAnimationFrame(frame)}
 },[demo.scope,id,filter,buyerFilter,offset,policyOffset,epoch,available])
 const act=async(operation:()=>Promise<void>)=>{if(pending)return;setPending(true);setError("");try{await operation();setEpoch(value=>value+1);await demo.refresh()}catch(failure){setError(message(failure))}finally{setPending(false)}}
 const name=(buyer:string)=>demo.team.find(member=>member.id===buyer)?.name||"Former Buyer"
 const status=(row:ApprovalRequest)=>row.consumed_order_id?"Ordered":row.status
 const offer=detail?.resource_reference?.type==="draft_order"?demo.commercial.find(record=>record.id===detail.proposition_id&&record.draftOrderId===detail.resource_reference?.id):undefined
 const decide=async(value:"approved"|"rejected"|"invalidated")=>{if(!detail)return;await demo.approvalAction("decide",{approvalId:detail.id,status:value});toast.success(value==="approved"?"Purchase approved. The requester can now prepare payment.":value==="rejected"?"Purchase rejected.":"Approval invalidated. The purchase can be edited again.")}
 if(!available)return <EmptyPanel title="Company approvals are unavailable." description="Open a Company workspace with Approvals enabled."/>
 return <div className="space-y-6" data-testid="company-approvals"><PageHeader compact eyebrow={demo.company?.name} title="Purchase approvals" description={admin?"Review your team's purchase requests and configure monthly authority.":"Follow your purchase requests and monthly purchasing authority."}/>
  {error&&<div role="alert" className="rounded-lg border p-4 text-sm">{error}<Button variant="link" onClick={()=>setEpoch(value=>value+1)}>Refresh</Button></div>}
  {loading?<p role="status" className="text-sm text-muted-foreground">Loading approvals…</p>:id?detail&&<>
   <Button variant="outline" onClick={()=>demo.go(demo.href("/approvals"))}>Back to requests</Button>
   <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]"><Card><CardHeader><CardTitle>Purchase request</CardTitle><CardDescription>{demo.company?.name}</CardDescription></CardHeader><CardContent className="space-y-5"><Badge variant="secondary">{status(detail)}</Badge><dl className="grid grid-cols-2 gap-3 text-sm"><dt>Buyer</dt><dd>{name(detail.buyer_id)}</dd><dt>Amount</dt><dd>{detail.amount} {detail.currency_code.toUpperCase()}</dd><dt>Period (UTC)</dt><dd>{detail.period.slice(0,7)}</dd><dt>Monthly allowance at request</dt><dd>{detail.policy_limit??"Not recorded on this historical request"}</dd><dt>Requested</dt><dd>{date(detail.created_at)}</dd></dl>
    {admin&&detail.status==="pending"&&detail.buyer_id!==demo.company?.buyerId&&detail.customer_id!==demo.customer?.id&&<div className="flex gap-2"><Button disabled={pending} onClick={()=>void act(()=>decide("approved"))}>Approve purchase</Button><Button variant="outline" disabled={pending} onClick={()=>void act(()=>decide("rejected"))}>Reject purchase</Button></div>}
    {["pending","approved"].includes(detail.status)&&!detail.reservation_id&&!detail.consumed_order_id&&(admin||detail.customer_id===demo.customer?.id)&&<Button variant="outline" disabled={pending} onClick={()=>void act(()=>decide("invalidated"))}>Invalidate approval to edit purchase</Button>}
    {detail.reservation_id&&!detail.consumed_order_id&&<p className="text-sm text-muted-foreground">Payment preparation has reserved this request. It cannot be invalidated while payment may still complete.</p>}
    {detail.cart_id&&!detail.consumed_order_id&&<Button variant="outline" disabled={pending||demo.busy} onClick={()=>void act(async()=>{await demo.selectRecoveryCart(detail.cart_id as string);demo.go(demo.href("/checkout"))})}>Open this cart</Button>}
    {offer&&<Button asChild variant="outline"><Link href={`${demo.href(offer.kind==="proposal"?"/proposals":"/quotes")}?offer=${encodeURIComponent(offer.id)}`}>Open accepted offer</Link></Button>}
    {detail.consumed_order_id&&<Button asChild variant="outline"><Link href={demo.href(`/orders/${detail.consumed_order_id}`)}>Open order</Link></Button>}
   </CardContent></Card><Card><CardHeader><CardTitle>Activity</CardTitle></CardHeader><CardContent><dl className="space-y-4 text-sm"><div><dt className="font-medium">Requested by {name(detail.buyer_id)}</dt><dd className="text-muted-foreground">{date(detail.created_at)}</dd></div>{detail.handled_at&&<div><dt className="font-medium">{detail.status==="rejected"?"Rejected":"Approved"} by {name(detail.handled_by||"")}</dt><dd className="text-muted-foreground">{date(detail.handled_at)}</dd></div>}{detail.invalidated_at&&<div><dt className="font-medium">Invalidated by {name(detail.invalidated_by||"")}</dt><dd className="text-muted-foreground">{date(detail.invalidated_at)}</dd></div>}{detail.consumed_order_id&&<div><dt className="font-medium">Order placed</dt><dd>Recorded against this approved request.</dd></div>}</dl></CardContent></Card></div>
   <Card><CardHeader><CardTitle>Reviewed products</CardTitle><CardDescription>The recorded purchase at submission; editing it requires invalidating the approval.</CardDescription></CardHeader><CardContent className="p-0"><Table><TableHeader><TableRow><TableHead>Product variant</TableHead><TableHead>Quantity</TableHead><TableHead>Total</TableHead></TableRow></TableHeader><TableBody>{(Array.isArray(detail.snapshot.items)?detail.snapshot.items:[]).map((value,index)=>{const item=object(value);return <TableRow key={scalar(item.id)||index}><TableCell>{scalar(item.title)}{!!item.variant_title&&<span className="block text-xs text-muted-foreground">{scalar(item.variant_title)}</span>}</TableCell><TableCell>{scalar(item.quantity)}</TableCell><TableCell>{scalar(item.total)} {detail.currency_code.toUpperCase()}</TableCell></TableRow>})}</TableBody></Table></CardContent></Card>
  </>:<>
   <div className="flex flex-wrap gap-3"><Select value={filter} onValueChange={value=>{setFilter(value);setOffset(0)}}><SelectTrigger className="w-48" aria-label="Approval status"><SelectValue/></SelectTrigger><SelectContent>{["all","pending","approved","rejected","invalidated"].map(value=><SelectItem key={value} value={value}>{value==="all"?"All statuses":value}</SelectItem>)}</SelectContent></Select>{admin&&<Select value={buyerFilter} onValueChange={value=>{setBuyerFilter(value);setOffset(0)}}><SelectTrigger className="w-60" aria-label="Requesting Buyer"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All Buyers</SelectItem>{demo.team.map(member=><SelectItem key={member.id} value={member.id}>{member.name||"Buyer"}</SelectItem>)}</SelectContent></Select>}</div>
   <Card><CardContent className="p-0"><Table><TableHeader><TableRow><TableHead>Request</TableHead><TableHead>Buyer</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody>{rows.map(row=><TableRow key={row.id}><TableCell><Link className="font-medium hover:underline" href={`${demo.href("/approvals")}?approval_id=${encodeURIComponent(row.id)}`}>{date(row.created_at)}</Link></TableCell><TableCell>{name(row.buyer_id)}</TableCell><TableCell>{row.amount} {row.currency_code.toUpperCase()}</TableCell><TableCell><Badge variant="secondary">{status(row)}</Badge></TableCell></TableRow>)}</TableBody></Table>{!rows.length&&<p className="p-6 text-sm text-muted-foreground">No purchase requests match these filters.</p>}</CardContent></Card>
   <div className="flex justify-between text-sm"><span>{count} requests</span><div className="flex gap-2"><Button variant="outline" disabled={!offset} onClick={()=>setOffset(value=>Math.max(0,value-20))}>Previous</Button><Button variant="outline" disabled={offset+20>=count} onClick={()=>setOffset(value=>value+20)}>Next</Button></div></div>
   <Card><CardHeader><CardTitle>Monthly purchasing authority</CardTitle><CardDescription>Member allowance per Company, currency and UTC calendar month. Zero requires approval for every order. Company Admins have unlimited authority.</CardDescription></CardHeader><CardContent className="space-y-5">
    {admin&&<form className="flex flex-wrap items-end gap-3" onSubmit={event=>{event.preventDefault();void act(async()=>{await demo.approvalAction("setPolicy",{buyerId,currencyCode:currency,limit});toast.success("Monthly purchasing authority saved.")})}}><div className="min-w-52 space-y-2"><Label>Member</Label><Select value={buyerId} onValueChange={setBuyerId}><SelectTrigger aria-label="Member allowance"><SelectValue placeholder="Choose an Member"/></SelectTrigger><SelectContent>{demo.team.filter(member=>member.role==="employee").map(member=><SelectItem key={member.id} value={member.id}>{member.name||"Member"}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label htmlFor="monthly-limit">Monthly limit ({currency.toUpperCase()||"currency unavailable"})</Label><Input id="monthly-limit" inputMode="decimal" value={limit} onChange={event=>setLimit(event.target.value)} required/></div><Button disabled={pending||!buyerId||!currency}>Save allowance</Button></form>}
    <Table><TableHeader><TableRow><TableHead>Buyer</TableHead><TableHead>Monthly limit</TableHead><TableHead>Currency</TableHead></TableRow></TableHeader><TableBody>{policies.map(policy=><TableRow key={policy.id}><TableCell>{name(policy.buyer_id)}</TableCell><TableCell>{policy.limit}</TableCell><TableCell>{policy.currency_code.toUpperCase()}</TableCell></TableRow>)}</TableBody></Table>{!policies.length&&<p className="text-sm text-muted-foreground">No custom allowances. Members require approval for every order.</p>}
    {policyCount>20&&<div className="flex gap-2"><Button variant="outline" disabled={!policyOffset} onClick={()=>setPolicyOffset(value=>Math.max(0,value-20))}>Previous allowances</Button><Button variant="outline" disabled={policyOffset+20>=policyCount} onClick={()=>setPolicyOffset(value=>value+20)}>Next allowances</Button></div>}
   </CardContent></Card>
  </>}
 </div>
}
