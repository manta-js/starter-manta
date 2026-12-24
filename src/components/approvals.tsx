"use client"
import {useEffect, useRef, useState} from "react"
import {useSearchParams} from "next/navigation"
import Link from "next/link"
import {toast} from "sonner"
import {useDemo} from "@/lib/demo-store"
import {approvalLandingDestination} from "@/lib/auth-navigation"
import type {ApprovalRequest, ApprovalPolicy, PolicyMode, Spending} from "@/lib/approvals"
import {Button} from "@/components/ui/button"
import {Input} from "@/components/ui/input"
import {Textarea} from "@/components/ui/textarea"
import {Label} from "@/components/ui/label"
import {Select, SelectTrigger, SelectValue, SelectContent, SelectItem} from "@/components/ui/select"
import {Card, CardHeader, CardTitle, CardDescription, CardContent} from "@/components/ui/card"
import {Table, TableHeader, TableBody, TableHead, TableRow, TableCell} from "@/components/ui/table"
import {Badge} from "@/components/ui/badge"
import {EmptyPanel, PageHeader} from "./shared"
import {canRequestApproval,purchaseActions,purchaseCheckoutPath} from "@/lib/approvals"
import {PurchaseEditor} from "./purchase-editor"
import {LoginPage} from "./content"
const message=(error:unknown)=>error instanceof Error?error.message:"The approval operation could not be confirmed. Refresh before trying again."
const amountLabel = (value: unknown, currency: string) => {
  if ((typeof value !== "string" && typeof value !== "number") || !String(value).trim() || !Number.isFinite(Number(value)) || !/^[a-z]{3}$/i.test(currency)) return "—"
  return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(Number(value))
}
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
 if(!demo.extensions.approvals?.read)return null
 const status=demo.extensions.approvalCart,request=status?.request
 const terminal=request?.status==="rejected"||request?.status==="invalidated"
 if(status?.mode==="unlimited"&&!request&&status.can_place&&!demo.extensions.approvalError)return null
 const canAsk=canRequestApproval(status,demo.extensions.paymentPrepared)
 const ask=async()=>{setPending(true);setError("");try{await demo.requestApproval()}catch(failure){setError(message(failure))}finally{setPending(false)}}
 return <Card><CardHeader><CardTitle>Purchase approval</CardTitle><CardDescription>Your company’s purchase rules apply to the final order total.</CardDescription></CardHeader><CardContent className="space-y-4">
  {(error||demo.extensions.approvalError)&&<p role="alert" className="text-sm">{error||demo.extensions.approvalError}</p>}
  {status&&<>
   {!(request&&status.role==="admin")&&<dl className="grid grid-cols-2 gap-3 text-sm"><dt className="text-muted-foreground">Purchase amount</dt><dd>{amountLabel(status.amount, status.currency_code)}</dd><dt className="text-muted-foreground">Purchase rule</dt><dd>{status.mode==="always"?"Approval required":status.limit===null?"Unlimited":`${amountLabel(status.limit, status.currency_code)} per ${status.mode==="monthly"?"month":"order"}`}</dd>{status.mode==="monthly"&&<><dt className="text-muted-foreground">Period (UTC)</dt><dd>{status.period.slice(0,7)}</dd><dt className="text-muted-foreground">Committed</dt><dd>{amountLabel(status.committed, status.currency_code)}</dd><dt className="text-muted-foreground">Reserved</dt><dd>{amountLabel(status.reserved, status.currency_code)}</dd><dt className="text-muted-foreground">Remaining</dt><dd>{amountLabel(status.remaining, status.currency_code)}</dd></>}</dl>}
   {canAsk&&!reviewed&&<p className="text-sm text-muted-foreground">Review delivery, taxes and the final total before requesting approval.</p>}
   {request?<div className="space-y-2"><Badge variant="secondary">{request.status[0].toUpperCase()+request.status.slice(1)}</Badge><p className="text-sm">{status.blocked_reason==="another_requester"?"Another Buyer has requested approval for this shared cart.":request.status==="pending"?"A company admin must review this purchase.":terminal?"This request is no longer active. You can revise the purchase and request approval again.":status.can_place?"You can pay for this purchase. Changes require a new review.":"Only the requester or a company admin can complete the approved purchase."}</p>{status.blocked_reason!=="another_requester"&&<Button asChild size="sm" variant="outline"><Link href={`${demo.href("/approvals")}?approval_id=${encodeURIComponent(request.id)}`}>Open request</Link></Button>}</div>:null}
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
 const admin=demo.company?.role==="admin",currency=demo.company?.currencyCode?.toLowerCase()||""
 const [rows,setRows]=useState<ApprovalRequest[]>([]),[detail,setDetail]=useState<ApprovalRequest|null>(null),[policies,setPolicies]=useState<ApprovalPolicy[]>([])
 const [offset,setOffset]=useState(0),[count,setCount]=useState(0),[policyOffset,setPolicyOffset]=useState(0),[policyCount,setPolicyCount]=useState(0),[filter,setFilter]=useState("all"),[buyerFilter,setBuyerFilter]=useState("all")
 const [loading,setLoading]=useState(true),[pending,setPending]=useState(false),[error,setError]=useState(""),[epoch,setEpoch]=useState(0),[buyerId,setBuyerId]=useState(""),[limit,setLimit]=useState("")
 const [mode,setMode]=useState<PolicyMode>("unlimited"),[spending,setSpending]=useState<Spending>()
 const capped=mode==="monthly"||mode==="per_order"
 const selectMember=async(member:string)=>{
  setBuyerId("");setPending(true);setError("")
  try{
   const result=await demo.approvalAction("policies",{buyerId:member,currencyCode:currency})
   if(!Array.isArray(result.policies))throw new Error("Could not load this member’s purchase rule.")
   const policy=(result.policies as ApprovalPolicy[]).find(row=>row.buyer_id===member)
   setMode(policy?.mode??"unlimited");setLimit(policy?.currency_code===currency&&policy.limit&&policy.limit!=="0"?policy.limit:"");setBuyerId(member)
  }catch(failure){setError(message(failure))}finally{setPending(false)}
 }
 const available=demo.business&&demo.extensions.approvals?.read===true
 useEffect(()=>{
  let canceled=false
  if(!available)return
  const frame=window.requestAnimationFrame(()=>{
  setLoading(true);setError("");setDetail(null)
  const load=async()=>{
   if(id){const value=await api.current("detail",{approvalId:id});const request=value.approval as ApprovalRequest;if(!request?.id||request.company_id!==demo.scope||typeof request.amount!=="string")throw new Error("Incomplete approval response");if(!canceled)setDetail(request)}
   else{const [page,policyPage]=await Promise.all([api.current("index",{offset,...(filter==="all"?{}:{status:filter}),...(buyerFilter==="all"?{}:{buyerId:buyerFilter})}),api.current("policies",{offset:policyOffset})]);if(!Array.isArray(page.approvals)||!Number.isSafeInteger(page.count)||!Array.isArray(policyPage.policies)||!Number.isSafeInteger(policyPage.count))throw new Error("Incomplete approval pagination");if(!canceled){setRows(page.approvals as ApprovalRequest[]);setCount(Number(page.count));setPolicies(policyPage.policies as ApprovalPolicy[]);setPolicyCount(Number(policyPage.count));setSpending(policyPage.spending as Spending|undefined)}}
  }
  void load().catch(failure=>{if(!canceled)setError(message(failure))}).finally(()=>{if(!canceled)setLoading(false)})
  })
  return()=>{canceled=true;window.cancelAnimationFrame(frame)}
 },[demo.scope,id,filter,buyerFilter,offset,policyOffset,epoch,available])
 const act=async(operation:()=>Promise<void>)=>{if(pending)return;setPending(true);setError("");try{await operation();window.dispatchEvent(new Event("approval-decision"));setEpoch(value=>value+1);await demo.refresh()}catch(failure){setError(message(failure))}finally{setPending(false)}}
 const name=(buyer:string)=>demo.team.find(member=>member.id===buyer)?.name||"Former Buyer"
 const status=(row:ApprovalRequest)=>row.consumed_order_id?"Ordered":row.status[0].toUpperCase()+row.status.slice(1)
 const actions=detail&&purchaseActions(detail,demo.company?.buyerId,demo.customer?.id,admin)
 const checkoutPath=detail&&purchaseCheckoutPath(detail)
 const decide=async(value:"approved"|"rejected"|"invalidated",reason?:string)=>{
  if(!detail)return
  await demo.approvalAction("decide",{approvalId:detail.id,status:value,...(value==="rejected"&&reason?{rejection_reason:reason}:{})})
  toast.success(value==="approved"?"Approved. You or the requester can place the order.":value==="rejected"?"Purchase rejected.":"Request withdrawn.")
 }
 if(!available)return <EmptyPanel title="Company approvals are unavailable." description="Open a Company workspace with Approvals enabled."/>
 return <div className="space-y-6" data-testid="company-approvals"><PageHeader compact eyebrow={demo.company?.name} title="Purchase approvals" description={admin?"Review your team's purchase requests and manage purchase limits.":"Follow your purchase requests and check your limits."}/>
  {error&&<div role="alert" className="rounded-lg border p-4 text-sm">{error}<Button variant="link" onClick={()=>setEpoch(value=>value+1)}>Refresh</Button></div>}
  {loading?<p role="status" className="text-sm text-muted-foreground">Loading approvals…</p>:id?detail&&<>
   <Button variant="outline" onClick={()=>demo.go(demo.href("/approvals"))}>Back to requests</Button>
   <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]"><Card><CardHeader><CardTitle>Purchase request</CardTitle><CardDescription>{demo.company?.name}</CardDescription></CardHeader><CardContent className="space-y-5 [&_tr>:first-child]:pl-0 [&_tr>:last-child]:pr-0"><Badge variant="secondary">{status(detail)}</Badge><dl className="grid grid-cols-2 gap-3 text-sm"><dt>Buyer</dt><dd>{name(detail.buyer_id)}</dd><dt>Amount</dt><dd>{amountLabel(detail.amount, detail.currency_code)}</dd><dt>Period (UTC)</dt><dd>{detail.period.slice(0,7)}</dd><dt>Requested</dt><dd>{date(detail.created_at)}</dd></dl>
    {actions?.decide&&(
     <PurchaseDecision key={detail.id} pending={pending||demo.busy}
       approve={()=>void act(()=>decide("approved"))} reject={reason=>void act(()=>decide("rejected",reason))}/>
    )}
    {detail.status==="rejected"&&(
     <div className="space-y-3">
      {detail.rejection_reason&&<div className="space-y-1">
       <p className="text-sm font-medium">Reason for rejection</p>
       <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{detail.rejection_reason}</p>
      </div>}
     </div>
    )}
    <div className="flex flex-wrap gap-2">
    {!detail.cart_id&&detail.proposition_id&&<Button asChild variant="outline"><Link href={demo.href(`/sales-proposals/${encodeURIComponent(detail.proposition_id)}`)}>View proposal</Link></Button>}
    {(detail.status==="approved"||(detail.status==="pending"&&!admin))&&!detail.reservation_id&&!detail.consumed_order_id&&(admin||detail.customer_id===demo.customer?.id)&&<Button variant="outline" disabled={pending} onClick={()=>void act(()=>decide("invalidated"))}>{detail.status==="pending"?"Withdraw request":"Cancel approval to edit"}</Button>}
    {detail.reservation_id&&!detail.consumed_order_id&&<p className="text-sm text-muted-foreground">Payment preparation has reserved this request. It cannot be invalidated while payment may still complete.</p>}
    {actions?.checkout&&checkoutPath&&<Button asChild><Link href={demo.href(checkoutPath)}>Place order</Link></Button>}
    {detail.consumed_order_id&&<Button asChild variant="outline"><Link href={demo.href(`/orders/${detail.consumed_order_id}`)}>Open order</Link></Button>}
    </div>
   </CardContent></Card><Card><CardHeader><CardTitle>Activity</CardTitle></CardHeader><CardContent><dl className="space-y-4 text-sm"><div><dt className="font-medium">Requested by {name(detail.buyer_id)}</dt><dd className="text-muted-foreground">{date(detail.created_at)}</dd></div>{detail.handled_at&&<div><dt className="font-medium">{detail.status==="rejected"?"Rejected":"Approved"} by {name(detail.handled_by||"")}</dt><dd className="text-muted-foreground">{date(detail.handled_at)}</dd></div>}{detail.invalidated_at&&<div><dt className="font-medium">Invalidated by {name(detail.invalidated_by||"")}</dt><dd className="text-muted-foreground">{date(detail.invalidated_at)}</dd></div>}{detail.consumed_order_id&&<div><dt className="font-medium">Order placed</dt><dd>Recorded against this approved request.</dd></div>}</dl></CardContent></Card></div>
   {actions?.edit&&checkoutPath&&<PurchaseEditor key={detail.id} request={detail} checkout={demo.href(checkoutPath)}/>}
   <Card><CardHeader><CardTitle>Reviewed products</CardTitle><CardDescription>Products and quantities at the time of this request.</CardDescription></CardHeader><CardContent className="p-0"><Table><TableHeader><TableRow><TableHead>Product variant</TableHead><TableHead>Quantity</TableHead><TableHead>Total</TableHead></TableRow></TableHeader><TableBody>{(Array.isArray(detail.snapshot.items)?detail.snapshot.items:[]).map((value,index)=>{const item=object(value);return <TableRow key={typeof item.id==="string"?item.id:index}><TableCell>{scalar(item.title||item.variant_title||item.variant_id||item.id)}{!!item.title&&!!item.variant_title&&<span className="block text-xs text-muted-foreground">{scalar(item.variant_title)}</span>}</TableCell><TableCell>{scalar(item.quantity)}</TableCell><TableCell>{amountLabel(item.total, detail.currency_code)}</TableCell></TableRow>})}</TableBody></Table></CardContent></Card>
  </>:<>
   <div className="flex flex-wrap gap-3"><Select value={filter} onValueChange={value=>{setFilter(value);setOffset(0)}}><SelectTrigger className="w-48" aria-label="Approval status"><SelectValue/></SelectTrigger><SelectContent>{["all","pending","approved","rejected","invalidated"].map(value=><SelectItem key={value} value={value}>{value==="all"?"All statuses":value}</SelectItem>)}</SelectContent></Select>{admin&&<Select value={buyerFilter} onValueChange={value=>{setBuyerFilter(value);setOffset(0)}}><SelectTrigger className="w-60" aria-label="Requesting Buyer"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All Buyers</SelectItem>{demo.team.map(member=><SelectItem key={member.id} value={member.id}>{member.name||"Buyer"}</SelectItem>)}</SelectContent></Select>}</div>
   <Card><CardContent className="px-0"><Table><TableHeader><TableRow><TableHead className="pl-6">Request</TableHead><TableHead>Buyer</TableHead><TableHead className="text-right">Amount</TableHead><TableHead className="pr-6 text-right">Status</TableHead></TableRow></TableHeader><TableBody>{rows.map(row=><TableRow key={row.id}><TableCell className="pl-6"><Link className="font-medium hover:underline" href={`${demo.href("/approvals")}?approval_id=${encodeURIComponent(row.id)}`}>{date(row.created_at)}</Link></TableCell><TableCell>{name(row.buyer_id)}</TableCell><TableCell className="text-right tabular-nums">{amountLabel(row.amount, row.currency_code)}</TableCell><TableCell className="pr-6 text-right"><Badge variant="secondary">{status(row)}</Badge></TableCell></TableRow>)}</TableBody></Table>{!rows.length&&<p className="p-6 text-sm text-muted-foreground">No purchase requests match these filters.</p>}</CardContent></Card>
   <div className="flex justify-between text-sm"><span>{count} requests</span><div className="flex gap-2"><Button variant="outline" disabled={!offset} onClick={()=>setOffset(value=>Math.max(0,value-20))}>Previous</Button><Button variant="outline" disabled={offset+20>=count} onClick={()=>setOffset(value=>value+20)}>Next</Button></div></div>
   {admin&&spending&&<Card>
    <CardHeader><CardTitle>Team spending</CardTitle><CardDescription>{spending.period.slice(0,7)} · Calendar month in UTC. Reserved amounts are pending payment.</CardDescription></CardHeader>
    <CardContent className="space-y-4 [&_tr>:first-child]:pl-0 [&_tr>:last-child]:pr-0">
     <Table><TableHeader><TableRow><TableHead>Buyer</TableHead><TableHead>Ordered</TableHead><TableHead>Reserved</TableHead></TableRow></TableHeader>
      <TableBody>{spending.budgets.map(row=><TableRow key={row.buyer_id+row.currency_code}><TableCell>{name(row.buyer_id)}</TableCell><TableCell>{amountLabel(row.committed, row.currency_code)}</TableCell><TableCell>{amountLabel(row.reserved, row.currency_code)}</TableCell></TableRow>)}</TableBody>
     </Table>
     {!spending.budgets.length&&<p className="text-sm text-muted-foreground">No purchases this month.</p>}
     {!!spending.orders.length&&<details><summary className="cursor-pointer text-sm font-medium">Recent orders</summary>
      <Table><TableHeader><TableRow><TableHead>Placed</TableHead><TableHead>Buyer</TableHead><TableHead>Total</TableHead></TableRow></TableHeader>
       <TableBody>{spending.orders.map(order=><TableRow key={order.order_id}><TableCell>{date(order.placed_at)}</TableCell><TableCell>{name(order.buyer_id)}</TableCell><TableCell>{amountLabel(order.amount, order.currency_code)}</TableCell></TableRow>)}</TableBody>
      </Table>
     </details>}
    </CardContent>
   </Card>}
   <Card>
    <CardHeader><CardTitle>Purchase rules</CardTitle><CardDescription>Members can order freely by default. When approval is required, a company admin reviews the request. After approval, the requester or a company admin can place the order.</CardDescription></CardHeader>
    <CardContent className="space-y-5 [&_tr>:first-child]:pl-0 [&_tr>:last-child]:pr-0">
     {admin&&<form className="space-y-4" onSubmit={event=>{event.preventDefault();void act(async()=>{await demo.approvalAction("setPolicy",{buyerId,currencyCode:currency,mode,limit:capped?limit:"0"});toast.success("Purchase rule saved.")})}}>
      <div className="flex flex-wrap items-end gap-3">
       <div className="min-w-52 space-y-2"><Label>Member</Label>
        <Select disabled={pending||!currency} value={buyerId} onValueChange={value=>void selectMember(value)}><SelectTrigger aria-label="Member"><SelectValue placeholder="Choose a member"/></SelectTrigger><SelectContent>{demo.team.filter(member=>member.role==="member").map(member=><SelectItem key={member.id} value={member.id}>{member.name||"Member"}</SelectItem>)}</SelectContent></Select>
       </div>
       {buyerId&&<>
        <div className="space-y-2"><Label>Rule ({currency.toUpperCase()})</Label>
         <Select disabled={pending} value={mode} onValueChange={value=>setMode(value as PolicyMode)}><SelectTrigger aria-label="Purchase rule"><SelectValue/></SelectTrigger><SelectContent>{Object.entries(rules).map(([key,rule])=><SelectItem key={key} value={key}>{rule.label}</SelectItem>)}</SelectContent></Select>
        </div>
        {capped&&<div className="space-y-2"><Label htmlFor="limit">Limit ({currency.toUpperCase()})</Label><Input disabled={pending} id="limit" inputMode="decimal" value={limit} onChange={event=>setLimit(event.target.value)} required/></div>}
        <Button disabled={pending}>Save rule</Button>
       </>}
      </div>
      {buyerId&&<p className="text-sm text-muted-foreground">{rules[mode].help}</p>}
     </form>}
     {!!policies.length&&<Table><TableHeader><TableRow><TableHead>Buyer</TableHead><TableHead>Rule</TableHead><TableHead>Limit</TableHead></TableRow></TableHeader><TableBody>{policies.map(policy=><TableRow key={policy.buyer_id+policy.currency_code}><TableCell>{name(policy.buyer_id)}</TableCell><TableCell>{rules[policy.mode].label}</TableCell><TableCell>{policy.mode==="always"||policy.mode==="unlimited"?"—":amountLabel(policy.limit, policy.currency_code)}</TableCell></TableRow>)}</TableBody></Table>}
    {policyCount>20&&<div className="flex gap-2"><Button variant="outline" disabled={!policyOffset} onClick={()=>setPolicyOffset(value=>Math.max(0,value-20))}>Previous rules</Button><Button variant="outline" disabled={policyOffset+20>=policyCount} onClick={()=>setPolicyOffset(value=>value+20)}>Next rules</Button></div>}
   </CardContent></Card>
  </>}
 </div>
}

const rules={
 unlimited:{label:"Unlimited",help:"This member can place orders of any amount."},
 always:{label:"Always request approval",help:"This member prepares the purchase and sends every order to an admin."},
 per_order:{label:"Per order",help:"Each order above this amount requires approval."},
 monthly:{label:"Monthly budget",help:"Approval is required for orders exceeding this member’s total budget for the calendar month (UTC)."},
}

function PurchaseDecision({pending,approve,reject}:{pending:boolean;approve:()=>void;reject:(reason:string)=>void}){
 const [rejecting,setRejecting]=useState(false)
 if(!rejecting)return <div className="flex flex-wrap gap-2">
  <Button disabled={pending} onClick={approve}>Approve</Button>
  <Button variant="outline" disabled={pending} onClick={()=>setRejecting(true)}>Reject</Button>
 </div>
 return <form className="space-y-3" onSubmit={event=>{
  event.preventDefault()
  if(!pending)reject(String(new FormData(event.currentTarget).get("reason")??"").trim())
 }}>
  <Label htmlFor="rejection-reason">Message to the requester (optional)</Label>
  <Textarea id="rejection-reason" name="reason" maxLength={1000} disabled={pending} placeholder="What should change before the next request?"/>
  <div className="flex flex-wrap gap-2">
   <Button type="submit" disabled={pending}>Confirm rejection</Button>
   <Button type="button" variant="outline" disabled={pending} onClick={()=>setRejecting(false)}>Cancel</Button>
  </div>
 </form>
}
