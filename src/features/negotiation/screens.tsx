"use client"
import Image from "next/image"
import Link from "next/link"
import {usePathname,useSearchParams} from "next/navigation"
import {isClosedProposal} from "./review"
import {ProposalCheckout} from "./checkout"
import {useState} from "react"
import {ArrowRight} from "lucide-react"
import {useDemo} from "@/lib/demo-store"
import {date, money, type CommercialRecord} from "@/lib/data"
import {Badge} from "@/components/ui/badge"
import {Button} from "@/components/ui/button"
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card"
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from "@/components/ui/table"
import {Label} from "@/components/ui/label"
import {Textarea} from "@/components/ui/textarea"

import {Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger} from "@/components/ui/sheet"
import {Separator} from "@/components/ui/separator"
import {AccountTemplateState, EmptyPanel, Notice, PageHeader, ProductPhoto} from "@/components/shared"
type CommercialCopy={title:string;description:string;tableTitle:string;emptyTitle:string;emptyDescription:string}
export function CommercialPage({ copy,action,notice }: { copy:CommercialCopy;action?:import("react").ReactNode;notice?:import("react").ReactNode }) {
  const demo=useDemo()
  const [, , companyId, , id, step, ...extra]=usePathname().split("/")
  const legacyId=useSearchParams().get("offer")
  const selectedId=id||legacyId
  const totals=new Map(demo.orders.filter(order=>order.scope===demo.scope).map(order=>[order.id,order.total]))
  const finalTotal=(record:CommercialRecord)=>(record.orderId?totals.get(record.orderId):undefined)??record.acceptedTotal
  const price=(record:CommercialRecord)=>{
    const total=finalTotal(record)
    const label=total!==undefined?(record.orderId?"Order":"Accepted"):record.status==="In review"?"Requested":"Offered"
    return <><span className="mr-1 text-xs font-normal text-muted-foreground">{label}</span>{money(total??record.total)}</>
  }
  const selected = demo.commercial.find(
    (r) => r.id === selectedId && r.company === demo.company?.id
  )
  if(selectedId){
    const unavailable=!selected || companyId!==demo.company?.id || extra.length>0 || (step && step!=="checkout")
    return <AccountTemplateState>{unavailable?
      <EmptyPanel title="Proposal unavailable" description="Check the company you selected or return to your proposals." href={demo.href("/sales-proposals")} action="All proposals"/>:
      <CommercialDetail key={selected.id} record={selected} checkout={step==="checkout"} finalTotal={finalTotal(selected)}/>
    }</AccountTemplateState>
  }
  const records = demo.commercial.filter((r) => r.company === demo.company?.id)
  return (
    <>
      <PageHeader
        compact
        title={copy.title}
        description={copy.description}
        action={action}
      />
      <AccountTemplateState>
        <div className="grid gap-5">
          {notice}
          {records.length ? (
            <Card className="overflow-hidden shadow-none">
              <CardHeader>
                <CardTitle className="text-base">
                  {copy.tableTitle}
                </CardTitle>
                <CardDescription>{demo.company?.name}</CardDescription>
              </CardHeader>
              <CardContent className="px-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-6">Reference</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden text-right sm:table-cell">Total</TableHead>
                      <TableHead className="w-12 pr-6">
                        <span className="sr-only">Details</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {records.map((record) => (
                      <TableRow
                        key={record.id}
                        data-testid={`commercial-record-${record.id}`}
                        className={isClosedProposal(record) ? "bg-muted/50 text-muted-foreground" : undefined}
                      >
                        <TableCell className="py-4 pl-4 whitespace-normal sm:pl-6">
                          <Link href={demo.href(`/sales-proposals/${encodeURIComponent(record.id)}`)} className="font-medium hover:underline">{record.displayId?`#${record.displayId}`:record.title}</Link>
                          <p className="mt-1 text-xs text-muted-foreground">{record.title}</p>
                          <p className="mt-1 text-xs text-muted-foreground sm:hidden">
                            {price(record)}
                          </p>
                        </TableCell>
                        <TableCell>
                          <ProposalStatus record={record} />
                        </TableCell>
                        <TableCell className="hidden text-right font-medium sm:table-cell">
                          {price(record)}
                        </TableCell>
                        <TableCell className="pr-4">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            asChild
                          ><Link data-testid={`view-commercial-${record.id}`} href={demo.href(`/sales-proposals/${encodeURIComponent(record.id)}`)}
                            aria-label={`View ${record.kind} ${record.displayId?`#${record.displayId}`:record.title}`}

                          >
                            <ArrowRight /></Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ) : (
            <EmptyPanel
              title={copy.emptyTitle}
              description={copy.emptyDescription}
              href={demo.href("/catalog")}
            />
          )}
        </div>
      </AccountTemplateState>
    </>
  )
}

const proposalDots = {
  "Ready to accept": "bg-emerald-600 dark:bg-emerald-400",
  "In review": "bg-blue-500",
  Accepted: "bg-blue-500",
  Declined: "bg-red-500",
  Cancelled: "bg-neutral-900 dark:bg-neutral-200",
  Withdrawn: "bg-neutral-900 dark:bg-neutral-200",
  Expired: "bg-neutral-900 dark:bg-neutral-200",
} satisfies Record<CommercialRecord["status"], string>

function ProposalStatus({ record }: { record: CommercialRecord }) {
  const dot = record.orderId ? "bg-neutral-500" : proposalDots[record.status]
  return (
    <Badge variant="outline" className="gap-1.5 rounded-sm bg-transparent px-2 py-1 font-normal text-neutral-700 dark:text-neutral-300">
      <span aria-hidden="true" className={`size-1.5 rounded-full ${dot}`} />
      {statusLabel(record)}
    </Badge>
  )
}

function statusLabel(record:CommercialRecord){
  if(record.orderId)return "Ordered"
  if(record.status==="Ready to accept")return "Ready for review"
  if(record.status==="Accepted")return "Checkout in progress"
  if(record.status==="In review")return "Awaiting a reply"
  return record.status
}

const eventLabels:Record<string,string>={
  transferred:"Request sent", requested:"Request sent",
  published:"Proposal received", changes_requested:"You requested changes",
  accepted:"Proposal accepted", confirmed:"Order placed", converted:"Order placed",
  cancelled:"Request cancelled", declined:"Proposal declined", withdrawn:"Proposal withdrawn",
}
type Activity = NonNullable<CommercialRecord["history"]>[number]

type SummaryContent = Pick<NonNullable<Activity["snapshot"]>, "lines" | "total" | "shipping" | "tax" | "discount"> & {
  currency?: string
  kind: "cart" | "proposal" | "request"
  deferred?: boolean
}

function ProposalSummary({lines, total, kind, deferred, currency, shipping, tax, discount}: SummaryContent) {
  const demo = useDemo()
  const format = (n: number) => currency && /^[A-Z]{3}$/i.test(currency)
    ? new Intl.NumberFormat("en-GB",{style:"currency",currency}).format(n) : money(n)
  const [heading, totalLabel] = {
    cart: ["Cart items", "Cart total"],
    proposal: ["Proposed items", "Proposal total"],
    request: ["Requested items", "Requested total"],
  }[kind]
  return (
    <Card data-testid="proposal-items" className="min-w-0 shadow-none">
      <CardHeader><CardTitle>{heading}</CardTitle></CardHeader>
      <CardContent className="space-y-5">
        {lines.map((line,index) => {
          const product = demo.productById(line.productId)
          const lineTotal = line.unitPrice != null ? line.quantity * line.unitPrice : line.total
          return (
            <div key={line.id || index} className="flex items-center gap-3 [overflow-wrap:anywhere] sm:gap-4">
              {(line.thumbnail || product?.image) && (
                <div className="h-20 w-16 shrink-0 overflow-hidden bg-muted">
                  {line.thumbnail ?
                    <Image unoptimized width={64} height={80} className="size-full object-cover" alt={line.title || product?.name || ""} src={line.thumbnail}/> :
                    product && <ProductPhoto product={product} variantId={line.variantId} />}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-medium">{line.title || product?.name || "Item"}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {line.size && line.size+" · "}{line.quantity} {line.quantity===1?"item":"items"}{line.unitPrice!=null && " · "+format(line.unitPrice)+" each"}
                </p>
              </div>
              {lineTotal!=null && <span className="text-sm font-medium tabular-nums">{format(lineTotal)}</span>}
            </div>
          )
        })}
        <Separator/>
        {!!discount && <div className="flex justify-between text-sm"><span>Discount</span><span>−{format(discount)}</span></div>}
        {!!shipping && <div className="flex justify-between text-sm"><span>Delivery</span><span>{format(shipping)}</span></div>}
        {!!tax && <div className="flex justify-between text-sm"><span>Tax</span><span>{format(tax)}</span></div>}
        {total!=null ? <div className="flex justify-between gap-3 font-medium"><span>{totalLabel}</span>{format(total)}</div> :
          <p className="text-sm text-muted-foreground">The total was not recorded at the time.</p>}
        {deferred && <p className="text-sm text-muted-foreground">Delivery and taxes are calculated at checkout.</p>}
      </CardContent>
    </Card>
  )
}

function HistoryEntry({entry, versions, reference}: {entry: Activity; reference: string; versions: Map<number, number>}) {
  const demo = useDemo()
  const original = entry.action === "transferred"
  const version = entry.revision ? versions.get(entry.revision) : undefined
  const received = entry.action === "published"
  const label = received && version && version > 1 ? "Updated proposal received" : eventLabels[entry.action] ?? entry.action.replaceAll("_"," ")
  const title = original ? "Original cart" : version ? `Version ${version}` : ""
  const snapshot = entry.snapshot
  const historical = original || (received && version !== undefined && version < versions.size)
  const description = [demo.company?.name, original ? reference.trim() : title, entry.created_at && date(entry.created_at)].filter(Boolean).join(" · ")
  return <li className="relative pb-5 text-sm last:pb-0">
    <span className="absolute -left-[25px] top-1.5 size-2 rounded-full bg-muted-foreground"/>
    <div className="flex flex-wrap justify-between gap-2">
      <div className="font-medium">{label}
        {title && (original || received || entry.action==="changes_requested") && <> · {historical && snapshot ?
          <Sheet>
            <SheetTrigger asChild>
              <button type="button" className="cursor-pointer underline underline-offset-4 hover:text-muted-foreground">{title}</button>
            </SheetTrigger>
            <SheetContent className="w-full gap-0 overflow-y-auto p-0 sm:max-w-2xl">
              <SheetHeader className="sr-only">
                <SheetTitle>{title}</SheetTitle>
                <SheetDescription>{description}</SheetDescription>
              </SheetHeader>
              <div className="min-w-0 px-4 py-8 sm:px-8 sm:py-10">
                <div className="pr-8">
                  <PageHeader compact title={original ? title : "Proposal"+reference} description={description}/>
                </div>
                <div className="grid gap-6">
                  <ProposalSummary {...snapshot} kind={original ? "cart" : "proposal"}/>
                  {entry.message && (
                    <Card className="min-w-0 shadow-none">
                      <CardHeader><CardTitle>{label}</CardTitle></CardHeader>
                      <CardContent className="whitespace-pre-wrap text-sm text-muted-foreground [overflow-wrap:anywhere]">{entry.message}</CardContent>
                    </Card>
                  )}
                </div>
              </div>
            </SheetContent>
          </Sheet> : title}</>}
      </div>
      {entry.created_at && <time dateTime={entry.created_at} className="text-muted-foreground">{date(entry.created_at)}</time>}
    </div>
    {entry.message && <p className="mt-1 whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">{entry.message}</p>}
  </li>
}

function CommercialDetail({record,finalTotal,checkout}:{record:CommercialRecord;finalTotal?:number;checkout:boolean}){
  const demo=useDemo()
  const [message,setMessage]=useState("")
  const [action,setAction]=useState<"change"|"cancel"|"decline"|null>(null)
  const [observedRevision,setRevision]=useState(record.revision)
  const [error,setError]=useState("")
  const [pending,setPending]=useState(false)
  const history=(record.history??[]).filter(e=>e.action!=="editing")
  const versions=new Map<number,number>()
  for(const entry of history){
    if(entry.action==="published"&&entry.revision&&!versions.has(entry.revision))versions.set(entry.revision,versions.size+1)
  }
  const ready=record.status==="Ready to accept"
  const canCheckout=!record.orderId && ((ready&&record.allowedActions?.includes("accept")) || (record.status==="Accepted"&&!!record.acceptance))
  const stale=observedRevision!==record.revision
  const busy=pending||demo.busy
  const list=demo.href("/sales-proposals")
  const detail=demo.href(`/sales-proposals/${encodeURIComponent(record.id)}`)
  const reference=record.displayId?` #${record.displayId}`:""
  const heading=versions.size?`Proposal${reference}`:`${record.title}${reference}`
  const respond=async()=>{
    if(!action||!observedRevision||stale||busy)return
    setPending(true);setError("")
    try{
      if(action==="decline")await demo.updateRecord(record.id,"Declined")
      else await demo.respondNegotiation(record.id,action==="change"?"reviseNegotiation":"cancelNegotiation",observedRevision,action==="change"?message.trim():undefined)
      setAction(null);setMessage("")
    }catch(failure){setError(failure instanceof Error?failure.message:"Refresh this proposal and try again.")}
    finally{setPending(false)}
  }
  const back=<Link className="mb-5 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground" href={checkout?detail:list}><ArrowRight className="size-4 rotate-180"/>{checkout?heading:"All proposals"}</Link>
  if(stale)return <>{back}<Notice title="This proposal has changed">Review the latest version before continuing.</Notice>
    <Button className="mt-4" asChild><Link href={detail} onClick={()=>{setAction(null);setMessage("");setRevision(record.revision)}}>Review latest version</Link></Button></>
  if(checkout&&canCheckout)return <>{back}<PageHeader compact title="Checkout" description={`${demo.company?.name} · ${heading}`}/><ProposalCheckout record={record}/></>
  return <>{back}
    <PageHeader compact title={heading} description={[demo.company?.name,versions.size?`Version ${versions.size}`:null,record.date?date(record.date):null].filter(Boolean).join(" · ")} action={<ProposalStatus record={record} />}/>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <ProposalSummary lines={record.lines} total={record.total} kind={versions.size?"proposal":"request"}
        deferred={record.deliveryDeferred&&!record.orderId}/>
      <Card className="min-w-0 shadow-none">
        <CardHeader><CardTitle>{record.orderId?"Order placed":ready?"Review your proposal":statusLabel(record)}</CardTitle></CardHeader>
        <CardContent className="grid gap-3">
          {record.orderId?<>{finalTotal!==undefined&&<p>Order total {money(finalTotal)}</p>}<Button onClick={()=>void demo.prepareOffer(record)}>View order</Button></>:
           action?<form className="grid gap-3" onSubmit={e=>{e.preventDefault();void respond()}}>
            {action==="change"?<><Label htmlFor="proposal-change">What would you like to change?</Label>
              <Textarea id="proposal-change" required maxLength={4000} value={message} onChange={e=>setMessage(e.target.value)} disabled={busy}/></>:<p>{action==="cancel"?"Cancel this request?":"Decline this proposal?"} This cannot be undone.</p>}
            <Button disabled={busy||(action==="change"&&!message.trim())}>{action==="change"?"Send request":action==="cancel"?"Confirm cancellation":"Confirm decline"}</Button>
            <Button variant="ghost" type="button" disabled={busy} onClick={()=>{setAction(null);setError("")}}>Go back</Button>
          </form>:<>
            {record.status==="In review"&&<p className="text-sm text-muted-foreground">{record.negotiationStatus==="changes_requested"?"Your sales team is reviewing your changes.":"Your sales team will respond here."}</p>}
            {canCheckout&&<Button asChild><Link href={detail+"/checkout"}>{ready?"Continue to checkout":"Resume checkout"}<ArrowRight/></Link></Button>}
            {ready&&!canCheckout&&<p>Contact your sales team to complete this purchase.</p>}
            {record.conversationActions?.includes("reviseNegotiation")&&<Button variant="outline" disabled={busy} onClick={()=>setAction("change")}>Request changes</Button>}
            {ready&&record.allowedActions?.includes("decline")?<Button variant="ghost" disabled={busy} onClick={()=>setAction("decline")}>Decline proposal</Button>:
             record.conversationActions?.includes("cancelNegotiation")&&<Button variant="ghost" disabled={busy} onClick={()=>setAction("cancel")}>Cancel request</Button>}
          </>}
          {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
        </CardContent>
      </Card>
      {!!history.length&&<Card className="min-w-0 shadow-none">
        <CardHeader><CardTitle>Proposal history</CardTitle></CardHeader>
        <CardContent><ol className="ml-1 border-l pl-5">
          {history.slice().reverse().map((entry,index)=>
            <HistoryEntry key={index} entry={entry} versions={versions} reference={reference}/>
          )}
        </ol></CardContent>
      </Card>}
    </div>
  </>
}
